#![cfg(test)]
//! Shaking the tree to see what falls off.

extern crate std;

use super::*;
use soroban_sdk::testutils::storage::{Instance as _, Persistent as _};
use soroban_sdk::testutils::{Address as _, Events as _, Ledger as _};
use soroban_sdk::Event as _;
use std::string::String as Text;
use std::vec::Vec as List;

/// The season the test trees are planted with: from the first instant of 1 December 2026 to the last of
/// 6 January 2027, UTC.
const FIRST_CALL: u64 = 1_796_083_200;
const LAST_CALL: u64 = 1_799_280_000;
/// What their top star says.
const FROM_THE_TOP: &str = "Merry Christmas and a happy New Year to one and all";
/// 18 December 2026, midnight UTC. A week to go, and the tree is open.
const ADVENT: u64 = 1_797_552_000;
/// 26 November 2026, midnight UTC. Planting weather, but not yet charting weather.
const PLANTING_DAY: u64 = 1_795_651_200;

/// Plants a fresh tree a week before Christmas, in a world where everybody signs whatever they are handed.
/// The gardener's star is already at the top, so every tree starts with one.
fn plant<'a>() -> (Env, ArborStellarisClient<'a>) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(ADVENT);
    let gardener = Address::generate(&env);
    let tree = sow(&env, &gardener, FIRST_CALL, LAST_CALL, FROM_THE_TOP);
    let client = ArborStellarisClient::new(&env, &tree);
    (env, client)
}

/// Plants a tree with this gardener, season and top greeting, and says where it is.
fn sow(env: &Env, gardener: &Address, first_call: u64, last_call: u64, greeting: &str) -> Address {
    env.register(
        ArborStellaris,
        (gardener.clone(), first_call, last_call, say(env, greeting)),
    )
}

fn say(env: &Env, text: &str) -> String {
    String::from_str(env, text)
}

/// What the proofreading elf makes of a greeting: nothing at all, or a lump of coal.
fn verdict(text: &str) -> Option<Coal> {
    read_closely(text.as_bytes()).err()
}

/// A new elf tries to hang this greeting on this branch.
fn hang_on(env: &Env, tree: &ArborStellarisClient, place: u32, text: &str) -> Result<u32, Coal> {
    match tree.try_chart(&Address::generate(env), &place, &0, &say(env, text)) {
        Ok(Ok(count)) => Ok(count),
        Err(Ok(coal)) => Err(coal),
        other => panic!("the tree fell over: {other:?}"),
    }
}

// ---------------------------------------------------------------------------------------------------------
//  Planting
// ---------------------------------------------------------------------------------------------------------

#[test]
fn the_gardener_tops_the_tree() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(PLANTING_DAY);
    let gardener = Address::generate(&env);
    let id = sow(&env, &gardener, FIRST_CALL, LAST_CALL, FROM_THE_TOP);
    let tree = ArborStellarisClient::new(&env, &id);

    // The star at the top went up with the tree, November or not. (On the real network the gardener has
    // to sign for the planting. In here, planting a test tree always counts as signed, so that part can
    // only be tried on a real network.)
    assert_eq!(tree.count(), 1);
    assert_eq!(tree.star_of(&gardener), Some(0));
    assert_eq!(
        tree.star(&0),
        Some(Star {
            place: 0,
            author: gardener.clone(),
            greeting: say(&env, FROM_THE_TOP),
            glow: 0,
            charted_at: PLANTING_DAY,
        })
    );

    // And that is all the gardener gets: one star, like everybody else, and no second helping.
    env.ledger().set_timestamp(ADVENT);
    assert_eq!(
        tree.try_chart(&gardener, &1, &0, &say(&env, "One more for me")),
        Err(Ok(Coal::OneStarEach))
    );
    // Nobody else gets the top either.
    assert_eq!(
        hang_on(&env, &tree, 0, "I fancy the crown"),
        Err(Coal::BranchTaken)
    );
}

#[test]
fn the_gardener_picks_the_season_and_the_words() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(PLANTING_DAY);
    let gardener = Address::generate(&env);

    // A tree for trying things out: open from the moment it is planted, for one week, with its own words.
    let a_week = 7 * 24 * 60 * 60;
    let id = sow(
        &env,
        &gardener,
        PLANTING_DAY,
        PLANTING_DAY + a_week,
        "Testing, testing, ho ho ho",
    );
    let tree = ArborStellarisClient::new(&env, &id);

    assert_eq!(
        tree.rules(),
        Rules {
            branches: 1_000,
            shortest: 3,
            longest: 140,
            glows: 6,
            first_call: PLANTING_DAY,
            last_call: PLANTING_DAY + a_week,
        }
    );
    assert_eq!(
        tree.star(&0).unwrap().greeting,
        say(&env, "Testing, testing, ho ho ho")
    );
    // Open at once: no waiting for December.
    assert!(tree.is_open());
    assert_eq!(hang_on(&env, &tree, 5, "Already?"), Ok(2));
    // And closed a week later, on the dot.
    env.ledger().set_timestamp(PLANTING_DAY + a_week - 1);
    assert_eq!(hang_on(&env, &tree, 6, "Last one in"), Ok(3));
    env.ledger().set_timestamp(PLANTING_DAY + a_week);
    assert!(!tree.is_open());
    assert_eq!(
        hang_on(&env, &tree, 7, "Wait for me"),
        Err(Coal::SeasonIsOver)
    );

    // A season that began before planting day is fine too: that is just another way to say "open now".
    env.ledger().set_timestamp(PLANTING_DAY);
    let earlier = sow(
        &env,
        &Address::generate(&env),
        1,
        PLANTING_DAY + a_week,
        "Open since forever",
    );
    assert!(ArborStellarisClient::new(&env, &earlier).is_open());
}

/// Tries to plant a tree that should not take root. Planting it must fail.
fn sow_badly(first_call: u64, last_call: u64, greeting: &str) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(PLANTING_DAY);
    sow(
        &env,
        &Address::generate(&env),
        first_call,
        last_call,
        greeting,
    );
}

#[test]
#[should_panic]
fn no_tree_with_a_season_that_ends_before_it_begins() {
    sow_badly(LAST_CALL, FIRST_CALL, FROM_THE_TOP);
}

#[test]
#[should_panic]
fn no_tree_with_a_season_of_no_time_at_all() {
    sow_badly(FIRST_CALL, FIRST_CALL, FROM_THE_TOP);
}

#[test]
#[should_panic]
fn no_tree_whose_season_is_already_over() {
    sow_badly(1, PLANTING_DAY, FROM_THE_TOP);
}

#[test]
#[should_panic]
fn no_tree_whose_season_was_written_in_milliseconds() {
    sow_badly(FIRST_CALL * 1_000, LAST_CALL * 1_000, FROM_THE_TOP);
}

#[test]
#[should_panic]
fn no_tree_that_opens_in_the_year_fifty_eight_thousand() {
    // Only the closing time has to be sensible for the check to bite, since opening must come before it.
    sow_badly(FIRST_CALL, LAST_CALL * 1_000, FROM_THE_TOP);
}

#[test]
#[should_panic]
fn no_tree_with_a_rude_star_on_top() {
    sow_badly(FIRST_CALL, LAST_CALL, "what the fuck");
}

#[test]
#[should_panic]
fn no_tree_with_a_blank_star_on_top() {
    sow_badly(FIRST_CALL, LAST_CALL, "Yo");
}

#[test]
fn a_tree_with_sensible_dates_does_take_root() {
    // The same helper, with nothing wrong: this is what keeps the tests above honest.
    sow_badly(FIRST_CALL, LAST_CALL, FROM_THE_TOP);
}

#[test]
fn not_a_star_before_december() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(PLANTING_DAY);
    let id = sow(
        &env,
        &Address::generate(&env),
        FIRST_CALL,
        LAST_CALL,
        FROM_THE_TOP,
    );
    let tree = ArborStellarisClient::new(&env, &id);

    assert!(!tree.is_open());
    assert_eq!(hang_on(&env, &tree, 5, "Am I early?"), Err(Coal::TooEarly));

    // 23:59:59 on 30 November: still too early.
    env.ledger().set_timestamp(FIRST_CALL - 1);
    assert!(!tree.is_open());
    assert_eq!(hang_on(&env, &tree, 5, "Now?"), Err(Coal::TooEarly));

    // Midnight. December. Go.
    env.ledger().set_timestamp(FIRST_CALL);
    assert!(tree.is_open());
    assert_eq!(hang_on(&env, &tree, 5, "First of December!"), Ok(2));
}

// ---------------------------------------------------------------------------------------------------------
//  The key to the potting shed
// ---------------------------------------------------------------------------------------------------------

/// A tree in a world of real signatures, and its gardener.
fn plant_with_gardener<'a>() -> (Env, ArborStellarisClient<'a>, Address) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(ADVENT);
    let gardener = Address::generate(&env);
    let id = sow(&env, &gardener, FIRST_CALL, LAST_CALL, FROM_THE_TOP);
    let tree = ArborStellarisClient::new(&env, &id);
    (env, tree, gardener)
}

/// The hash of some code that was never uploaded anywhere.
fn code_nobody_has(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[7; 32])
}

#[test]
fn the_gardener_holds_the_key() {
    let (env, tree, gardener) = plant_with_gardener();
    assert_eq!(tree.gardener(), Some(gardener.clone()));

    // Repotting asks for the gardener's signature, and nobody else's. With it, the tree's own checks
    // are satisfied; what stops this particular repotting is the network, which has never heard of the
    // code. (A real repotting, with real code, is tried against the built contract outside these tests.)
    let refused = tree.try_upgrade(&code_nobody_has(&env));
    assert!(
        matches!(refused, Err(Err(_))),
        "the network should refuse code it does not have, not the tree: {refused:?}"
    );
    // Nothing happened to the tree.
    assert_eq!(tree.gardener(), Some(gardener));
    assert_eq!(tree.count(), 1);
}

#[test]
fn nobody_else_gets_into_the_potting_shed() {
    let (env, tree, gardener) = plant_with_gardener();
    // From here on signatures have to be real, and nobody gives one.
    env.set_auths(&[]);

    assert!(tree.try_upgrade(&code_nobody_has(&env)).is_err());
    assert!(tree.try_seal().is_err());
    assert_eq!(tree.gardener(), Some(gardener));
}

#[test]
fn the_key_can_be_thrown_away_for_good() {
    let (env, tree, gardener) = plant_with_gardener();

    tree.seal();
    // It was the gardener's signature that was asked for, and it was announced.
    assert_eq!(env.auths()[0].0, gardener);
    let sealed = Sealed {
        gardener: gardener.clone(),
    };
    assert_eq!(env.events().all(), [sealed.to_xdr(&env, &tree.address)]);

    // Nobody holds the key now, and no code will ever replace this code.
    assert_eq!(tree.gardener(), None);
    assert_eq!(
        tree.try_upgrade(&code_nobody_has(&env)),
        Err(Ok(Coal::SealedForGood))
    );
    // There is nothing left to throw away, either.
    assert_eq!(tree.try_seal(), Err(Ok(Coal::SealedForGood)));

    // The tree itself carries on as before: the gardener keeps the top star, and stars still go up.
    assert_eq!(tree.star_of(&gardener), Some(0));
    assert_eq!(hang_on(&env, &tree, 4, "Sealed with a kiss"), Ok(2));
}

// ---------------------------------------------------------------------------------------------------------
//  Hanging stars
// ---------------------------------------------------------------------------------------------------------

#[test]
fn a_star_goes_up() {
    let (env, tree) = plant();
    let elf = Address::generate(&env);

    assert_eq!(tree.count(), 1);
    assert_eq!(tree.star(&7), None);
    assert_eq!(tree.star_of(&elf), None);

    let up = tree.chart(&elf, &7, &1, &say(&env, "Warm wishes"));

    assert_eq!(up, 2);
    assert_eq!(tree.count(), 2);
    assert_eq!(tree.star_of(&elf), Some(7));
    assert_eq!(
        tree.star(&7),
        Some(Star {
            place: 7,
            author: elf,
            greeting: say(&env, "Warm wishes"),
            glow: 1,
            charted_at: ADVENT,
        })
    );
    // The neighbours are still bare.
    assert_eq!(tree.star(&6), None);
    assert_eq!(tree.star(&8), None);
}

#[test]
fn every_new_star_twinkles() {
    let (env, tree) = plant();
    let elf = Address::generate(&env);

    tree.chart(&elf, &42, &2, &say(&env, "Merry Christmas, everyone"));

    // The announcement carries the words too, so the tree could be drawn again from announcements alone.
    let twinkle = Twinkle {
        author: elf,
        place: 42,
        glow: 2,
        greeting: say(&env, "Merry Christmas, everyone"),
    };
    assert_eq!(env.events().all(), [twinkle.to_xdr(&env, &tree.address)]);
}

#[test]
fn nobody_hangs_a_star_in_your_name() {
    let (env, tree) = plant();
    // From here on signatures have to be real, and nobody gives one.
    env.set_auths(&[]);
    let elf = Address::generate(&env);

    assert!(tree
        .try_chart(&elf, &9, &0, &say(&env, "Warm wishes"))
        .is_err());
    assert_eq!(tree.count(), 1);
    assert_eq!(tree.star(&9), None);
}

#[test]
fn one_star_each_and_one_star_per_branch() {
    let (env, tree) = plant();
    let early_bird = Address::generate(&env);
    tree.chart(&early_bird, &3, &0, &say(&env, "First!"));

    // Somebody else fancies the same branch.
    assert_eq!(hang_on(&env, &tree, 3, "Second!"), Err(Coal::BranchTaken));

    // The early bird fancies a second star.
    assert_eq!(
        tree.try_chart(&early_bird, &4, &0, &say(&env, "Me again")),
        Err(Ok(Coal::OneStarEach))
    );

    // Nothing changed.
    assert_eq!(tree.count(), 2);
    assert_eq!(tree.star(&4), None);
    assert_eq!(tree.star(&3).unwrap().greeting, say(&env, "First!"));
}

#[test]
fn the_tree_has_a_top_and_a_bottom() {
    let (env, tree) = plant();
    assert_eq!(hang_on(&env, &tree, 1, "Just under the crown"), Ok(2));
    assert_eq!(hang_on(&env, &tree, 999, "Down by the presents"), Ok(3));
    assert_eq!(
        hang_on(&env, &tree, 1_000, "Somewhere over the fence"),
        Err(Coal::NoSuchBranch)
    );
    assert_eq!(
        hang_on(&env, &tree, u32::MAX, "On the moon"),
        Err(Coal::NoSuchBranch)
    );
}

#[test]
fn starlight_comes_in_six_flavours() {
    let (env, tree) = plant();
    for glow in 0..6 {
        let elf = Address::generate(&env);
        let place = 10 + glow;
        tree.chart(&elf, &place, &glow, &say(&env, "Shine on"));
        assert_eq!(tree.star(&place).unwrap().glow, glow);
    }
    let elf = Address::generate(&env);
    assert_eq!(
        tree.try_chart(&elf, &20, &6, &say(&env, "Ultraviolet, please")),
        Err(Ok(Coal::UnknownGlow))
    );
}

#[test]
fn the_elves_go_home_after_the_sixth_of_january() {
    let (env, tree) = plant();
    assert!(tree.is_open());

    // 23:59:59 on 6 January: still time for one more.
    env.ledger().set_timestamp(LAST_CALL - 1);
    assert!(tree.is_open());
    assert_eq!(hang_on(&env, &tree, 1, "Just made it"), Ok(2));

    // Midnight.
    env.ledger().set_timestamp(LAST_CALL);
    assert!(!tree.is_open());
    assert_eq!(
        hang_on(&env, &tree, 2, "Too late?"),
        Err(Coal::SeasonIsOver)
    );

    // The stars that made it are still there to read, next year and the one after.
    env.ledger().set_timestamp(LAST_CALL + 60 * 60 * 24 * 365);
    assert_eq!(tree.star(&1).unwrap().greeting, say(&env, "Just made it"));
    assert_eq!(tree.count(), 2);
}

#[test]
fn a_full_tree_takes_no_more() {
    let (env, tree) = plant();
    // Hanging a thousand stars by hand takes a while, so tell the tree it is already full.
    env.as_contract(&tree.address, || {
        env.storage().instance().set(&Shelf::HowMany, &BRANCHES);
    });

    assert_eq!(tree.count(), 1_000);
    assert!(!tree.is_open());
    assert_eq!(
        hang_on(&env, &tree, 5, "Room for one more?"),
        Err(Coal::TreeIsFull)
    );
}

// ---------------------------------------------------------------------------------------------------------
//  Reading the tree
// ---------------------------------------------------------------------------------------------------------

#[test]
fn stars_come_by_the_armful() {
    let (env, tree) = plant();
    // The gardener's star is at 0 already.
    for place in [5, 24, 25, 30, 999] {
        hang_on(&env, &tree, place, "Ho ho ho").unwrap();
    }

    let places = |from: u32, how_many: u32| -> List<u32> {
        tree.stars(&from, &how_many)
            .iter()
            .map(|star| star.place)
            .collect()
    };

    assert_eq!(places(0, 25), [0, 5, 24]);
    assert_eq!(places(25, 25), [25, 30]);
    assert_eq!(places(0, 6), [0, 5]);
    assert!(places(50, 25).is_empty());
    // Asking for the lot gets you an armful, no more.
    assert_eq!(places(0, 1_000), [0, 5, 24]);
    // Reaching past the bottom of the tree is harmless.
    assert_eq!(places(990, 25), [999]);
    assert!(places(1_000, 25).is_empty());
    assert!(places(u32::MAX, u32::MAX).is_empty());
    assert!(places(3, 0).is_empty());
}

#[test]
fn the_rules_are_on_the_door() {
    let (_env, tree) = plant();
    assert_eq!(
        tree.rules(),
        Rules {
            branches: 1_000,
            shortest: 3,
            longest: 140,
            glows: 6,
            // 1 December 2026, 00:00:00 UTC.
            first_call: 1_796_083_200,
            // 7 January 2027, 00:00:00 UTC.
            last_call: 1_799_280_000,
        }
    );
}

// ---------------------------------------------------------------------------------------------------------
//  Watering
// ---------------------------------------------------------------------------------------------------------

#[test]
fn watering_keeps_the_tree_green() {
    let (env, tree) = plant();
    let days_left =
        |key: Shelf| env.as_contract(&tree.address, || env.storage().persistent().get_ttl(&key));
    let tree_days_left = || env.as_contract(&tree.address, || env.storage().instance().get_ttl());
    let the_most = env.as_contract(&tree.address, || env.storage().max_ttl());
    let freshly_planted = tree_days_left();

    let elf = Address::generate(&env);
    tree.chart(&elf, &3, &0, &say(&env, "Do not let me dry out"));

    // A new star is paid up for a season, and so is the one at the top...
    assert_eq!(days_left(Shelf::Star(3)), A_SEASON_OF_LEDGERS);
    assert_eq!(days_left(Shelf::StarOf(elf.clone())), A_SEASON_OF_LEDGERS);
    assert_eq!(days_left(Shelf::Star(0)), A_SEASON_OF_LEDGERS);
    // ...but whoever hangs a star is not handed the bill for the whole tree.
    assert_eq!(tree_days_left(), freshly_planted);
    assert!(freshly_planted < the_most);

    // Along comes somebody with a watering can. No signature needed, and bare branches do not count.
    assert_eq!(tree.water(&0, &25), 2);
    assert_eq!(days_left(Shelf::Star(3)), the_most);
    assert_eq!(days_left(Shelf::StarOf(elf.clone())), the_most);
    assert_eq!(tree_days_left(), the_most);

    // A good while later everything is a little drier...
    let a_while = 30 * A_DAY_OF_LEDGERS;
    env.ledger().set_sequence_number(a_while);
    assert_eq!(days_left(Shelf::Star(3)), the_most - a_while);
    assert_eq!(tree_days_left(), the_most - a_while);

    // ...until the next watering.
    assert_eq!(tree.water(&0, &25), 2);
    assert_eq!(days_left(Shelf::Star(3)), the_most);
    assert_eq!(days_left(Shelf::StarOf(elf)), the_most);
    assert_eq!(tree_days_left(), the_most);

    // Watering a bare stretch waters nothing.
    assert_eq!(tree.water(&500, &25), 0);
    assert_eq!(tree.water(&u32::MAX, &u32::MAX), 0);
}

// ---------------------------------------------------------------------------------------------------------
//  Brightening
// ---------------------------------------------------------------------------------------------------------

#[test]
fn a_star_can_be_brightened() {
    let (env, tree) = plant();
    let author = Address::generate(&env);
    tree.chart(&author, &7, &1, &say(&env, "Warm wishes"));
    let (ada, bo) = (Address::generate(&env), Address::generate(&env));

    assert_eq!(tree.shine(&7), 0);
    assert!(!tree.has_brightened(&ada, &7));

    // No star of your own is needed, and each admirer counts once.
    assert_eq!(tree.brighten(&ada, &7), 1);
    assert_eq!(tree.brighten(&bo, &7), 2);
    assert_eq!(tree.shine(&7), 2);
    assert!(tree.has_brightened(&ada, &7));
    assert!(tree.has_brightened(&bo, &7));
    assert!(!tree.has_brightened(&author, &7));

    // The star itself is exactly as it was hung, and the neighbours are none the brighter.
    assert_eq!(tree.star(&7).unwrap().greeting, say(&env, "Warm wishes"));
    assert_eq!(tree.count(), 2);
    assert_eq!(tree.shine(&0), 0);
    assert_eq!(tree.shine(&8), 0);

    // One wallet may brighten as many stars as it likes: the one at the top, too.
    assert_eq!(tree.brighten(&ada, &0), 1);
    assert_eq!(tree.shine(&7), 2);
}

#[test]
fn every_brightening_gleams() {
    let (env, tree) = plant();
    let admirer = Address::generate(&env);

    tree.brighten(&admirer, &0);

    let gleam = Gleam {
        admirer,
        place: 0,
        shine: 1,
    };
    assert_eq!(env.events().all(), [gleam.to_xdr(&env, &tree.address)]);
}

#[test]
fn once_is_plenty_and_never_your_own() {
    let (env, tree) = plant();
    let author = Address::generate(&env);
    tree.chart(&author, &7, &0, &say(&env, "Warm wishes"));
    let admirer = Address::generate(&env);

    assert_eq!(tree.brighten(&admirer, &7), 1);
    assert_eq!(tree.try_brighten(&admirer, &7), Err(Ok(Coal::OnceIsPlenty)));
    assert_eq!(tree.try_brighten(&author, &7), Err(Ok(Coal::NotYourOwn)));
    assert_eq!(tree.shine(&7), 1);

    // The author is welcome to brighten somebody else's, though.
    assert_eq!(tree.brighten(&author, &0), 1);
}

#[test]
fn there_is_no_brightening_thin_air() {
    let (env, tree) = plant();
    let admirer = Address::generate(&env);

    assert_eq!(tree.try_brighten(&admirer, &8), Err(Ok(Coal::BareBranch)));
    assert_eq!(
        tree.try_brighten(&admirer, &1_000),
        Err(Ok(Coal::NoSuchBranch))
    );
    assert_eq!(
        tree.try_brighten(&admirer, &u32::MAX),
        Err(Ok(Coal::NoSuchBranch))
    );
    assert_eq!(tree.shine(&8), 0);
    assert_eq!(tree.shine(&u32::MAX), 0);
    assert!(!tree.has_brightened(&admirer, &8));

    // A refusal leaves no note behind: once a star does hang there, the same wallet may brighten it.
    hang_on(&env, &tree, 8, "Here now").unwrap();
    assert_eq!(tree.brighten(&admirer, &8), 1);
}

#[test]
fn nobody_brightens_in_your_name() {
    let (env, tree) = plant();
    // From here on signatures have to be real, and nobody gives one.
    env.set_auths(&[]);
    let admirer = Address::generate(&env);

    assert!(tree.try_brighten(&admirer, &0).is_err());
    assert_eq!(tree.shine(&0), 0);
    assert!(!tree.has_brightened(&admirer, &0));
}

#[test]
fn brightening_keeps_to_the_season() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(PLANTING_DAY);
    let gardener = Address::generate(&env);
    let id = sow(&env, &gardener, FIRST_CALL, LAST_CALL, FROM_THE_TOP);
    let tree = ArborStellarisClient::new(&env, &id);
    let admirer = Address::generate(&env);

    // The top star is up already, but the elves are not taking applause yet.
    env.ledger().set_timestamp(FIRST_CALL - 1);
    assert_eq!(tree.try_brighten(&admirer, &0), Err(Ok(Coal::TooEarly)));

    env.ledger().set_timestamp(LAST_CALL - 1);
    assert_eq!(tree.brighten(&admirer, &0), 1);

    // After the last call the tree is a keepsake, and its stars are as bright as they will ever be.
    env.ledger().set_timestamp(LAST_CALL);
    assert_eq!(
        tree.try_brighten(&Address::generate(&env), &0),
        Err(Ok(Coal::SeasonIsOver))
    );
    assert_eq!(tree.shine(&0), 1);
}

#[test]
fn brightness_is_watered_with_the_star() {
    let (env, tree) = plant();
    let days_left =
        |key: Shelf| env.as_contract(&tree.address, || env.storage().persistent().get_ttl(&key));
    let tree_days_left = || env.as_contract(&tree.address, || env.storage().instance().get_ttl());
    let the_most = env.as_contract(&tree.address, || env.storage().max_ttl());
    let freshly_planted = tree_days_left();
    let admirer = Address::generate(&env);

    tree.brighten(&admirer, &0);

    // The count and the note are paid up for a season, and the admirer is not handed the tree's bill.
    assert_eq!(days_left(Shelf::Shine(0)), A_SEASON_OF_LEDGERS);
    assert_eq!(
        days_left(Shelf::Shone(admirer.clone(), 0)),
        A_SEASON_OF_LEDGERS
    );
    assert_eq!(tree_days_left(), freshly_planted);

    // The watering can reaches the count as well as the star.
    assert_eq!(tree.water(&0, &25), 1);
    assert_eq!(days_left(Shelf::Shine(0)), the_most);
    assert_eq!(days_left(Shelf::Star(0)), the_most);
}

// ---------------------------------------------------------------------------------------------------------
//  The proofreading elf
//
//  Most of what the elf is tested on lives in greetings.txt, next to this file. The web page's filter is
//  checked against the same book (tools/check-filters.mjs), so the two cannot drift apart without a test
//  somewhere going red.
// ---------------------------------------------------------------------------------------------------------

const THE_BOOK: &str = include_str!("greetings.txt");

/// Every greeting in the book that carries one of these verdicts.
fn pages_marked(verdicts: &[&str]) -> List<Text> {
    let mut pages = List::new();
    for line in THE_BOOK.lines() {
        if line.trim().is_empty() || line.starts_with('#') {
            continue;
        }
        let (verdict, greeting) = line
            .split_once(" | ")
            .unwrap_or_else(|| panic!("a line in the book has no verdict: {line}"));
        if verdicts.contains(&verdict) {
            pages.push(spell_out(greeting));
        }
    }
    assert!(
        !pages.is_empty(),
        "nothing in the book is marked {verdicts:?}"
    );
    pages
}

/// Turns the book's \u{HEX} notes back into the characters they stand for.
fn spell_out(written: &str) -> Text {
    let mut spelled = Text::new();
    let mut rest = written;
    while let Some(at) = rest.find("\\u{") {
        let (plain, note) = rest.split_at(at);
        let end = note.find('}').expect("a \\u{ in the book is never closed");
        let code = u32::from_str_radix(&note[3..end], 16).expect("not a number in \\u{}");
        spelled.push_str(plain);
        spelled.push(char::from_u32(code).expect("no such character"));
        rest = &note[end + 1..];
    }
    spelled + rest
}

/// Checks that every greeting with these marks in the book gets this verdict from the elf.
fn the_elf_says(marks: &[&str], expected: Option<Coal>) {
    for page in pages_marked(marks) {
        assert_eq!(verdict(&page), expected, "greeting: {page:?}");
    }
}

#[test]
fn every_page_of_the_book_has_a_verdict_the_elf_knows() {
    let known = [
        "fine",
        "page",
        "TooQuiet",
        "Scribble",
        "Naughty",
        "NoAdverts",
        "KeepYourSecrets",
    ];
    let mut pages = 0;
    for line in THE_BOOK.lines() {
        if line.trim().is_empty() || line.starts_with('#') {
            continue;
        }
        let verdict = line.split_once(" | ").map(|(verdict, _)| verdict);
        assert!(
            verdict.is_some_and(|verdict| known.contains(&verdict)),
            "a line in the book has no verdict the elf knows: {line}"
        );
        pages += 1;
    }
    assert!(pages > 150, "the book has lost pages: only {pages} left");
}

#[test]
fn nice_greetings_go_straight_up() {
    // "page" greetings are ones only the web page turns away. The elf has no quarrel with them.
    the_elf_says(&["fine", "page"], None);
}

#[test]
fn scribbles_are_sent_back() {
    the_elf_says(&["Scribble"], Some(Coal::Scribble));

    // Bytes that are not text at all: half an emoji.
    assert_eq!(read_closely(&[0xF0, 0x9F, 0x8E]), Err(Coal::Scribble));
    // The same through the front door, where the greeting arrives in the ledger's own wrapping.
    let env = Env::default();
    let half_a_tree = String::from_bytes(&env, &[0xF0, 0x9F, 0x8E]);
    assert_eq!(proofread(&half_a_tree), Err(Coal::Scribble));
}

#[test]
fn the_naughty_list_is_checked_twice() {
    the_elf_says(&["Naughty"], Some(Coal::Naughty));
}

#[test]
fn a_tree_is_not_a_noticeboard() {
    the_elf_says(&["NoAdverts"], Some(Coal::NoAdverts));
}

#[test]
fn secret_keys_stay_secret() {
    the_elf_says(&["KeepYourSecrets"], Some(Coal::KeepYourSecrets));
}

#[test]
fn a_real_key_adds_up_and_a_lookalike_does_not() {
    // Made from the bytes 1 to 32, so it opens nobody's wallet, but it is packed and summed like a real one.
    let real = "SAAQEAYEAUDAOCAJBIFQYDIOB4IBCEQTCQKRMFYYDENBWHA5DYPSBF5K";
    assert!(is_a_real_secret(real.as_bytes()));

    // Change any one character and the sums no longer come out.
    for at in 0..real.len() {
        let mut nearly = real.as_bytes().to_vec();
        nearly[at] = if nearly[at] == b'A' { b'B' } else { b'A' };
        assert!(!is_a_real_secret(&nearly), "changed at {at}");
    }
    // Too short, too long, or not the right kind of character: not a key.
    assert!(!is_a_real_secret(&real.as_bytes()[1..]));
    assert!(!is_a_real_secret((Text::from(real) + "A").as_bytes()));
    assert!(!is_a_real_secret(real.to_lowercase().as_bytes()));
    assert!(!is_a_real_secret(b""));

    // The sums are the same ones addresses use, so a real address is a second opinion on the arithmetic:
    // this is the one the top of the tree was planted from on the test network.
    assert!(is_a_real_secret(
        b"GCOV5FCZP52NL2YIKHJY34ED5BPEF6PN2JT3UD2TWWEQSKTFEJWFTMFP"
    ));
}

#[test]
fn the_elf_leaves_most_hats_on() {
    // With every hat taken off, each of these would read as a word on the list. None of them is one:
    // to drink up (Polish), may it be no worse (Czech), to the peak (Slovenian), a tight knot (Turkish).
    for innocent in [
        "spić śmietankę",
        "SPIĆ",
        "ať není hůře",
        "HŮŘE",
        "na špic",
        "sıkık bir düğüm",
    ] {
        assert_eq!(verdict(innocent), None, "greeting: {innocent:?}");
    }
}

#[test]
fn every_word_on_the_list_is_written_the_way_the_elf_reads() {
    // A word the elf would read differently from how it is listed could never be matched.
    let lists = [
        NAUGHTY,
        NAUGHTY_STARTS,
        NAUGHTY_ENDS,
        NAUGHTY_MIDDLES,
        ACTUALLY_FINE,
    ];
    for word in lists.into_iter().flatten() {
        for letter in word.chars() {
            assert_eq!(read_plainly(letter), letter, "in {word:?}");
            assert!(
                is_wordy(letter),
                "{letter:?} in {word:?} would end the word"
            );
            assert!(!is_hushed(letter), "{letter:?} in {word:?} is skipped");
        }
    }
    for (first, second) in NAUGHTY_PAIRS {
        for letter in first.chars().chain(second.chars()) {
            assert_eq!(read_plainly(letter), letter, "in {first:?} {second:?}");
            assert!(is_wordy(letter));
        }
    }
}

#[test]
fn not_too_quiet_and_not_too_chatty() {
    the_elf_says(&["TooQuiet"], Some(Coal::TooQuiet));
    assert_eq!(verdict(""), Some(Coal::TooQuiet));

    // "ho ho ho ... ho": 46 times "ho " and one last "ho" is exactly 140 bytes.
    let jolly = Text::from("ho ").repeat(46) + "ho";
    assert_eq!(jolly.len(), 140);
    assert_eq!(verdict(&jolly), None);
    assert_eq!(verdict(&(jolly + "!")), Some(Coal::TooChatty));

    // The limit counts bytes, not letters: 70 two-byte letters fit, 71 do not.
    assert_eq!(verdict(&"é".repeat(70)), None);
    assert_eq!(verdict(&"é".repeat(71)), Some(Coal::TooChatty));

    // A full page of anything is still read to the end without the elf running out of paper.
    for letter in [
        "ß", "Я", "Ё", "🎄", "!", "x", "7", "ok ", "ъ-", "Ć", "İ", "Ÿ", "ı", "…", "“", "a\u{E47}",
    ] {
        let mut page = letter.repeat(140 / letter.len());
        if page.ends_with(' ') {
            page.pop();
        }
        assert_eq!(verdict(&page), None, "a page of {letter:?}");
    }

    // Too long is too long even before anybody looks at what it says.
    let env = Env::default();
    let an_essay = say(&env, &"blah ".repeat(60));
    assert_eq!(proofread(&an_essay), Err(Coal::TooChatty));
}

#[test]
fn no_scribble_can_knock_the_elf_over() {
    // The tree can never be mended, so the elf must cope with anything at all without falling off its
    // stool. Here it reads forty thousand greetings made of rubbish. Any verdict will do. Falling over
    // (a panic) would not: on the real tree that turns somebody's honest greeting into a failed transaction.
    let mut seed: u64 = 0x2026_1225;
    let mut roll = |sides: usize| {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        (seed % sides as u64) as usize
    };
    let scraps = [
        "a",
        "s",
        "S",
        "ss",
        "A",
        "é",
        "É",
        "ß",
        "я",
        "Я",
        "ё",
        "й",
        "ı",
        "İ",
        "🎄",
        "🏴",
        "中",
        "한",
        "ไ",
        "ก็",
        "ć",
        "Ć",
        "Ł",
        "Ÿ",
        "…",
        "“",
        "—",
        "¡",
        "\u{E47}",
        "\u{5B7}",
        "\u{64E}",
        "\u{483}",
        "\u{20D7}",
        "\u{1F3F4}\u{E0067}\u{E0062}",
        "\u{E0065}\u{E006E}\u{E0067}",
        "SAAQEAYEAUDAOCAJBIFQYDIOB4IBCEQTCQKRMFYYDENBWHA5DYPSBF5K",
        "SBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        " ",
        "  ",
        ".",
        "-",
        "_",
        "*",
        "!",
        "@",
        "$",
        "0",
        "1",
        "3",
        "5",
        "7",
        "9",
        "fuck",
        "shit",
        "sss",
        "kurw",
        "пизд",
        "хуй",
        "kill",
        "yourself",
        "http://",
        "www.",
        ".com",
        ".io",
        "t.me/",
        "bob@",
        "G",
        "GA",
        "SA",
        "CA",
        "MA",
        "ABCDEFGH234567",
        "\n",
        "\t",
        "\u{0}",
        "\u{85}",
        "\u{A0}",
        "\u{AD}",
        "\u{300}",
        "\u{301}",
        "\u{200B}",
        "\u{200C}",
        "\u{200D}",
        "\u{202E}",
        "\u{2066}",
        "\u{2800}",
        "\u{3000}",
        "\u{3164}",
        "\u{FE0F}",
        "\u{FEFF}",
        "\u{FFFD}",
        "\u{E0067}",
        "\u{E007F}",
        "\u{E000}",
        "\u{10FFFF}",
    ];

    for _ in 0..20_000 {
        // Scraps of real writing, glued together any old how...
        let mut rubbish = Text::new();
        for _ in 0..roll(48) {
            rubbish.push_str(scraps[roll(scraps.len())]);
        }
        let _ = read_closely(rubbish.as_bytes());
        // ...and the same torn off at a random byte, which may leave half a letter at the end.
        let torn = &rubbish.as_bytes()[..roll(rubbish.len() + 1)];
        let _ = read_closely(torn);

        // And bytes that were never writing in the first place.
        let noise: List<u8> = (0..roll(160)).map(|_| roll(256) as u8).collect();
        let _ = read_closely(&noise);
    }

    // Keys and addresses are found by their length, so try every length around the ones that matter.
    for start in ["S", "G", "C", "M", "SA", "GA", "CA", "MA"] {
        for length in 50..75 {
            let nearly_a_key = Text::from(start) + &"A".repeat(length - start.len());
            let _ = read_closely(nearly_a_key.as_bytes());
        }
    }
}

#[test]
fn coal_is_handed_out_at_the_door() {
    // The same checks, through the front door: a refused greeting leaves no trace on the tree.
    let (env, tree) = plant();
    assert_eq!(hang_on(&env, &tree, 1, "Yo"), Err(Coal::TooQuiet));
    assert_eq!(
        hang_on(&env, &tree, 1, "Merry\nChristmas"),
        Err(Coal::Scribble)
    );
    assert_eq!(hang_on(&env, &tree, 1, "fu\u{200B}ck"), Err(Coal::Scribble));
    assert_eq!(hang_on(&env, &tree, 1, "sh1t happens"), Err(Coal::Naughty));
    assert_eq!(
        hang_on(&env, &tree, 1, "cheapstars.xyz"),
        Err(Coal::NoAdverts)
    );
    assert_eq!(tree.count(), 1);
    assert_eq!(tree.star(&1), None);

    assert_eq!(hang_on(&env, &tree, 1, "Shiitake soup for everyone"), Ok(2));
}
