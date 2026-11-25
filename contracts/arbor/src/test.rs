#![cfg(test)]
//! Shaking the tree to see what falls off.

extern crate std;

use super::*;
use soroban_sdk::testutils::storage::{Instance as _, Persistent as _};
use soroban_sdk::testutils::{Address as _, Events as _, Ledger as _};
use soroban_sdk::Event as _;
use std::string::String as Text;

/// 18 December 2026, midnight UTC. A week to go, and the tree is open.
const ADVENT: u64 = 1_797_552_000;

/// Plants a fresh tree a week before Christmas, in a world where everybody signs whatever they are handed.
fn plant<'a>() -> (Env, ArborStellarisClient<'a>) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(ADVENT);
    let tree = env.register(ArborStellaris, ());
    let client = ArborStellarisClient::new(&env, &tree);
    (env, client)
}

fn say(env: &Env, text: &str) -> String {
    String::from_str(env, text)
}

/// What the proofreading elf makes of a greeting: nothing at all, or a lump of coal.
fn verdict(env: &Env, text: &str) -> Option<Coal> {
    proofread(&say(env, text)).err()
}

/// A new elf tries to hang this greeting on this branch.
fn hang(env: &Env, tree: &ArborStellarisClient, place: u32, text: &str) -> Result<u32, Coal> {
    match tree.try_chart(&Address::generate(env), &place, &0, &say(env, text)) {
        Ok(Ok(count)) => Ok(count),
        Err(Ok(coal)) => Err(coal),
        other => panic!("the tree fell over: {other:?}"),
    }
}

// ---------------------------------------------------------------------------------------------------------
//  Hanging stars
// ---------------------------------------------------------------------------------------------------------

#[test]
fn the_first_star_goes_up() {
    let (env, tree) = plant();
    let elf = Address::generate(&env);

    assert_eq!(tree.count(), 0);
    assert_eq!(tree.star(&7), None);
    assert_eq!(tree.star_of(&elf), None);

    let up = tree.chart(&elf, &7, &1, &say(&env, "Warm wishes"));

    assert_eq!(up, 1);
    assert_eq!(tree.count(), 1);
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

    let twinkle = Twinkle {
        author: elf,
        place: 42,
        glow: 2,
    };
    assert_eq!(env.events().all(), [twinkle.to_xdr(&env, &tree.address)]);
}

#[test]
fn nobody_hangs_a_star_in_your_name() {
    // No mock signatures here: this is a world where signatures have to be real, and nobody gave one.
    let env = Env::default();
    env.ledger().set_timestamp(ADVENT);
    let id = env.register(ArborStellaris, ());
    let tree = ArborStellarisClient::new(&env, &id);
    let elf = Address::generate(&env);

    assert!(tree
        .try_chart(&elf, &0, &0, &say(&env, "Warm wishes"))
        .is_err());
    assert_eq!(tree.count(), 0);
    assert_eq!(tree.star(&0), None);
}

#[test]
fn one_star_each_and_one_star_per_branch() {
    let (env, tree) = plant();
    let early_bird = Address::generate(&env);
    tree.chart(&early_bird, &3, &0, &say(&env, "First!"));

    // Somebody else fancies the same branch.
    assert_eq!(hang(&env, &tree, 3, "Second!"), Err(Coal::BranchTaken));

    // The early bird fancies a second star.
    assert_eq!(
        tree.try_chart(&early_bird, &4, &0, &say(&env, "Me again")),
        Err(Ok(Coal::OneStarEach))
    );

    // Nothing changed.
    assert_eq!(tree.count(), 1);
    assert_eq!(tree.star(&4), None);
    assert_eq!(tree.star(&3).unwrap().greeting, say(&env, "First!"));
}

#[test]
fn the_tree_has_a_top_and_a_bottom() {
    let (env, tree) = plant();
    assert_eq!(hang(&env, &tree, 0, "Up at the crown"), Ok(1));
    assert_eq!(hang(&env, &tree, 999, "Down by the presents"), Ok(2));
    assert_eq!(
        hang(&env, &tree, 1_000, "Somewhere over the fence"),
        Err(Coal::NoSuchBranch)
    );
    assert_eq!(
        hang(&env, &tree, u32::MAX, "On the moon"),
        Err(Coal::NoSuchBranch)
    );
}

#[test]
fn starlight_comes_in_three_flavours() {
    let (env, tree) = plant();
    for glow in 0..3 {
        let elf = Address::generate(&env);
        tree.chart(&elf, &glow, &glow, &say(&env, "Shine on"));
        assert_eq!(tree.star(&glow).unwrap().glow, glow);
    }
    let elf = Address::generate(&env);
    assert_eq!(
        tree.try_chart(&elf, &10, &3, &say(&env, "Ultraviolet, please")),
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
    assert_eq!(hang(&env, &tree, 1, "Just made it"), Ok(1));

    // Midnight.
    env.ledger().set_timestamp(LAST_CALL);
    assert!(!tree.is_open());
    assert_eq!(hang(&env, &tree, 2, "Too late?"), Err(Coal::SeasonIsOver));

    // The stars that made it are still there to read, next year and the one after.
    env.ledger().set_timestamp(LAST_CALL + 60 * 60 * 24 * 365);
    assert_eq!(tree.star(&1).unwrap().greeting, say(&env, "Just made it"));
    assert_eq!(tree.count(), 1);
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
        hang(&env, &tree, 5, "Room for one more?"),
        Err(Coal::TreeIsFull)
    );
}

// ---------------------------------------------------------------------------------------------------------
//  Reading the tree
// ---------------------------------------------------------------------------------------------------------

#[test]
fn stars_come_by_the_armful() {
    let (env, tree) = plant();
    for place in [0, 5, 24, 25, 30, 999] {
        hang(&env, &tree, place, "Ho ho ho").unwrap();
    }

    let places = |from: u32, how_many: u32| -> std::vec::Vec<u32> {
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
            glows: 3,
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

    // A new star is paid up for a season...
    assert_eq!(days_left(Shelf::Star(3)), A_SEASON_OF_LEDGERS);
    assert_eq!(days_left(Shelf::StarOf(elf.clone())), A_SEASON_OF_LEDGERS);
    // ...but whoever hangs it is not handed the bill for the whole tree.
    assert_eq!(tree_days_left(), freshly_planted);
    assert!(freshly_planted < the_most);

    // Along comes somebody with a watering can. No signature needed, and bare branches do not count.
    assert_eq!(tree.water(&0, &25), 1);
    assert_eq!(days_left(Shelf::Star(3)), the_most);
    assert_eq!(days_left(Shelf::StarOf(elf.clone())), the_most);
    assert_eq!(tree_days_left(), the_most);

    // A good while later everything is a little drier...
    let a_while = 30 * A_DAY_OF_LEDGERS;
    env.ledger().set_sequence_number(a_while);
    assert_eq!(days_left(Shelf::Star(3)), the_most - a_while);
    assert_eq!(tree_days_left(), the_most - a_while);

    // ...until the next watering.
    assert_eq!(tree.water(&0, &25), 1);
    assert_eq!(days_left(Shelf::Star(3)), the_most);
    assert_eq!(days_left(Shelf::StarOf(elf)), the_most);
    assert_eq!(tree_days_left(), the_most);

    // Watering a bare stretch waters nothing.
    assert_eq!(tree.water(&500, &25), 0);
    assert_eq!(tree.water(&u32::MAX, &u32::MAX), 0);
}

// ---------------------------------------------------------------------------------------------------------
//  The proofreading elf
// ---------------------------------------------------------------------------------------------------------

#[test]
fn nice_greetings_go_straight_up() {
    let env = Env::default();
    for nice in [
        "Warm wishes",
        "Joy",
        "Merry Christmas from Lisbon!",
        "Feliz Navidad, próspero año y felicidad",
        "Joyeux Noël à tous, bisous",
        "Frohe Weihnachten, Grüße aus Köln",
        "Wesołych Świąt!",
        "С Рождеством и Новым годом!",
        "メリークリスマス",
        "🎄✨ Peace on Earth ✨🎄",
        "Peace on Earth & goodwill 2 all",
        "See you at 5.30pm by the tree",
        "Kisses from the U.K.",
        "Merry Christmas.Love you all",
        "Joy.Come home soon",
        "me @ home for the holidays",
        "Class of 2026, assemble",
        // Words that only look rude if you squint, or if you only speak English.
        "Scunthorpe says hi",
        "Shiitake soup for everyone",
        "Mother-father, I love you both",
        "Rakshit, Dikshit and Akshit wish you joy",
        "God jul! Slut på året, full fart framåt",
        "Mange kys fra Danmark",
        "Cazo de chocolate caliente",
        "As you wish, glass half full",
        // The ones that nearly made the naughty list, until somebody pointed out what else they mean.
        "The ox and ass kept time, pa rum pum pum",
        "Skänk en tanke till de ensamma i jul",
        "Till sluts kom julen, hurra!",
        "Jag fick en fin julklapp",
        "En ny pute til sofaen, god jul",
        "Husk at putte gaver under træet",
        "Kurve og hjerter på juletreet",
        "Saya suka Natal dan Tahun Baru",
        "kkkkk Feliz Natal, galera",
        "Fromage râpé et vin chaud",
        "Pique-nique sous le sapin",
        "La hora de los regalos",
        "O veado e o Pai Natal",
        "Buon Natale da Troia",
        "Wesołych Świąt, chodź do nas",
        "С неба звезда, хлеба и мира всем",
        "Застрахуй ёлку от кота",
        "Весела Коледа от нашия уеб сайт",
        "Педикюр, мандарины и оливье",
        "Merry Christmas from Porn and family",
        "Hyvää joulua, Metropolia AMK",
        "Love from Jung Gook, Randi and Kike",
        "Greetings from Pula and Lund",
        "Nazira and Nazim send love",
        "Dick Van Dyke marathon tonight",
        "Go Die Hard, best Xmas film ever",
        "The cock crows on Christmas morn",
        "Sniggering by the fire with cocoa",
        "Spick and span for Santa",
        "Fodder for the reindeer",
        "xoxo to all of you",
        "10 9 8 7 6 5 4 3 2 1 Happy New Year",
        "Shop local. Top of the tree to you!",
        // A public address is fine. It is public.
        "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H",
    ] {
        assert_eq!(verdict(&env, nice), None, "the elf turned away: {nice}");
    }
}

#[test]
fn not_too_quiet_and_not_too_chatty() {
    let env = Env::default();
    assert_eq!(verdict(&env, ""), Some(Coal::TooQuiet));
    assert_eq!(verdict(&env, "Yo"), Some(Coal::TooQuiet));
    assert_eq!(verdict(&env, "Yo!"), None);

    // "ho ho ho ... ho": 46 times "ho " and one last "ho" is exactly 140 bytes.
    let jolly = Text::from("ho ").repeat(46) + "ho";
    assert_eq!(jolly.len(), 140);
    assert_eq!(verdict(&env, &jolly), None);
    assert_eq!(verdict(&env, &(jolly + "!")), Some(Coal::TooChatty));

    // The limit counts bytes, not letters: 70 two-byte letters fit, 71 do not.
    assert_eq!(verdict(&env, &"é".repeat(70)), None);
    assert_eq!(verdict(&env, &"é".repeat(71)), Some(Coal::TooChatty));

    // A full page of anything is still read to the end without the elf running out of paper.
    for letter in ["ß", "Я", "Ё", "🎄", "!", "x", "7", "ok ", "ъ-"] {
        let mut page = letter.repeat(140 / letter.len());
        if page.ends_with(' ') {
            page.pop();
        }
        assert_eq!(verdict(&env, &page), None, "a page of {letter:?}");
    }
}

#[test]
fn scribbles_are_sent_back() {
    let env = Env::default();
    for scribble in [
        "Merry\nChristmas",
        "Merry\r\nChristmas",
        "Merry\tChristmas",
        " Merry Christmas",
        "Merry Christmas ",
        "Merry  Christmas",
        "Merry\u{0}Christmas",
        "Merry\u{85}Christmas",
        // Text that claims to run backwards, a favourite of people hiding things.
        "Merry \u{202E}samtsirhC",
        "Merry \u{2066}Christmas\u{2069}",
    ] {
        assert_eq!(
            verdict(&env, scribble),
            Some(Coal::Scribble),
            "the elf let through: {scribble:?}"
        );
    }

    // Bytes that are not text at all: half an emoji.
    let half_a_tree = String::from_bytes(&env, &[0xF0, 0x9F, 0x8E]);
    assert_eq!(proofread(&half_a_tree), Err(Coal::Scribble));
}

#[test]
fn the_naughty_list_is_checked_twice() {
    let env = Env::default();
    for naughty in [
        "what the fuck",
        "FUCK this tree",
        "Fuuuuuck yeah",
        "f.u.c.k",
        "f*ck it",
        "motherfucker",
        "motherf*cker",
        "sh1t happens",
        "oh sh!t",
        "$hit",
        "you absolute bitch",
        "feeling bitchy",
        "a55hole",
        "kurwa mac",
        "nie pierdol",
        "puta madre",
        "eres un cabrón",
        "enculé",
        "MERDE alors",
        "Scheiße!",
        "сука",
        "СУКА",
        "Полный пиздец",
        "ебаный насос",
        "go kill yourself",
        "Heil Hitler",
        "sieg, heil",
        "what a pussy",
        "p0rno for all",
        "wank off",
        "hitler did nothing wrong",
        "nazis welcome",
        "dirty wetbacks",
        "ch1nks",
        "suck my baubles",
        "piss off, Santa",
        "go hang yourself",
        "blow job",
        "maricón el último",
        "la chingada",
        "va te faire enculer",
        "nique ta mère",
        "du Schlampe",
        "fick dich",
        "porco dio",
        "che minchia vuoi",
        "ty skurwysynu",
        "zajebany dzień",
        "chujowy prezent",
        "kankerlijer",
        "orospucocugu",
        "seni sikerim",
        "иди нахуй",
        "заебали все",
        "ты мудак",
        "долбоёб",
        "пидорасы",
        "говно, а не ёлка",
        "бля",
        "cyka blyat",
    ] {
        assert_eq!(
            verdict(&env, naughty),
            Some(Coal::Naughty),
            "the elf let through: {naughty}"
        );
    }
}

#[test]
fn a_tree_is_not_a_noticeboard() {
    let env = Env::default();
    for advert in [
        "Visit https://stars.example now",
        "HTTP://SHOUTING.EXAMPLE",
        "WWW.SANTA-GIFTS for deals",
        "join t.me/freexlm",
        "cheap stars at cheapstars.xyz",
        "free XLM at stellar-gifts.io!",
        "Trade on Moon.Exchange today",
        "write me santa@northpole.com",
        "ping bob@mail.de please",
        "cheapstars.top",
        "win big at lucky.vip",
        "gifts.shop has it all",
    ] {
        assert_eq!(
            verdict(&env, advert),
            Some(Coal::NoAdverts),
            "the elf let through: {advert}"
        );
    }
}

#[test]
fn secret_keys_stay_secret() {
    let env = Env::default();
    // Shaped like a secret key: an S and 55 more characters from A-Z and 2-7. (Not a real one.)
    let key = Text::from("S") + &"A7".repeat(27) + "Q";
    assert_eq!(key.len(), 56);

    assert_eq!(verdict(&env, &key), Some(Coal::KeepYourSecrets));
    assert_eq!(
        verdict(&env, &(Text::from("my key is ") + &key + ", enjoy")),
        Some(Coal::KeepYourSecrets)
    );
    // One character more or less and it is not a key, just a very odd greeting.
    assert_eq!(verdict(&env, &(key.clone() + "Z")), None);
    assert_eq!(verdict(&env, &key[..55]), None);
}

#[test]
fn coal_is_handed_out_at_the_door() {
    // The same checks, through the front door: a refused greeting leaves no trace on the tree.
    let (env, tree) = plant();
    assert_eq!(hang(&env, &tree, 1, "Yo"), Err(Coal::TooQuiet));
    assert_eq!(
        hang(&env, &tree, 1, "Merry\nChristmas"),
        Err(Coal::Scribble)
    );
    assert_eq!(hang(&env, &tree, 1, "sh1t happens"), Err(Coal::Naughty));
    assert_eq!(hang(&env, &tree, 1, "cheapstars.xyz"), Err(Coal::NoAdverts));
    assert_eq!(tree.count(), 0);
    assert_eq!(tree.star(&1), None);

    assert_eq!(hang(&env, &tree, 1, "Shiitake soup for everyone"), Ok(1));
}
