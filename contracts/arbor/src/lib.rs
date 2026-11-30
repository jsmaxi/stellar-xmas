//! Arbor Stellaris: a community Christmas tree on Stellar, where every star is a greeting.
//!
//! ```text
//!                 +
//!                 .
//!                * .
//!               . * .
//!              * . + *
//!             . * . * .
//!            * + . * . *
//!           . * . * + . *
//!          * . * . * . * .
//!         '---------------'
//! ```
//!
//! How the tree works, in one breath: you pick a free place, write a short greeting, choose how your star
//! glows, and sign. The star hangs there for good, as far as this code goes: nothing in it can take a star
//! down or tidy one up, for anybody.
//!
//! If somebody else's star warms your heart, you can brighten it (see `brighten`): once per wallet per star,
//! never your own, and for good, like everything else on the tree. The stars most people brightened shine
//! the brightest. That is all the applause this tree knows.
//!
//! The gardener who planted the tree gets the star at the very top, three decisions made on planting day
//! (when the season opens, when it closes, what the top star says), and one key: the key to the potting
//! shed. With it the gardener can replace this code with new code (see `upgrade`), to mend a fault that
//! turns up after planting. That is a real power, and it is better said plainly than left in the small
//! print: new code could do anything, including things this code refuses to. Every use of the key is
//! announced, `gardener` says who holds it, and it can be thrown away for good (see `seal`). After that
//! the tree is exactly what it is, forever.

#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, BytesN,
    ContractExecutable, Env, String, Vec,
};

// ---------------------------------------------------------------------------------------------------------
//  House rules. The web page checks the same things, but these are the ones that actually count.
// ---------------------------------------------------------------------------------------------------------

/// Places on the tree, numbered from the crown (0) down to the lowest bough (999). One star each.
const BRANCHES: u32 = 1_000;
/// A greeting needs at least this many bytes. "Yo" is not a greeting, it is a hiccup.
const SHORTEST: u32 = 3;
/// ...and at most this many. It is a star, not a newsletter.
const LONGEST: u32 = 140;
/// Starlight comes in six flavours: 0 amber, 1 ivory, 2 frost, 3 ember, 4 spruce, 5 plum.
const GLOWS: u32 = 6;
/// The very top of the tree. It belongs to whoever planted it.
const THE_TOP: u32 = 0;
/// The furthest ahead a season may be set, in seconds: five years. Nobody plans a Christmas tree further
/// out than that, but it is very easy to write a date in milliseconds by mistake, and that lands in the
/// year 58,000 or so. A tree that opens then is a tree that never opens.
const A_SENSIBLE_WAIT: u64 = 5 * 366 * 24 * 60 * 60;
/// The most stars `stars` will hand over, or `water` will water, in one go. Any more and the sack rips.
const ARMFUL: u32 = 25;
/// About one day of ledgers, at one every five seconds.
const A_DAY_OF_LEDGERS: u32 = 17_280;
/// A hundred days of them: how long a new star is sure to hang before anybody needs to water it.
const A_SEASON_OF_LEDGERS: u32 = 100 * A_DAY_OF_LEDGERS;

// ---------------------------------------------------------------------------------------------------------
//  The things we keep, announce and complain about.
// ---------------------------------------------------------------------------------------------------------

/// One greeting, hung on the tree.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Star {
    /// Which branch it hangs on.
    pub place: u32,
    /// Who hung it.
    pub author: Address,
    /// What it says.
    pub greeting: String,
    /// How it glows: 0 amber, 1 ivory, 2 frost, 3 ember, 4 spruce, 5 plum.
    pub glow: u32,
    /// When it went up, in seconds since 1970, as the ledger saw it.
    pub charted_at: u64,
}

/// The house rules, for any page or person who likes to read the sign before knocking.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Rules {
    pub branches: u32,
    pub shortest: u32,
    pub longest: u32,
    pub glows: u32,
    pub first_call: u64,
    pub last_call: u64,
}

/// When stars may go up. Chosen by the gardener on planting day and never changed after.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Season {
    /// The first instant a star may go up, in seconds since 1970, UTC. (The star at the top is excused.)
    pub first_call: u64,
    /// The instant it is too late. From then on the elves go home and the tree is a keepsake.
    pub last_call: u64,
}

/// Where things are kept.
#[contracttype]
#[derive(Clone)]
pub enum Shelf {
    /// The star on a given branch.
    Star(u32),
    /// The branch a given wallet's star hangs on. This is what makes "one star each" stick.
    StarOf(Address),
    /// How many stars are up.
    HowMany,
    /// How bright the star on a given branch has been made: how many wallets have brightened it.
    Shine(u32),
    /// A note that a given wallet has brightened the star on a given branch. This is what makes "once
    /// each" stick. The note says nothing; being there is the whole message.
    Shone(Address, u32),
    /// When the season opens and closes.
    Season,
    /// Who holds the key to the potting shed. Gone once the key has been thrown away.
    Gardener,
}

/// Announced when the gardener replaces the tree's code, so that nobody has to find out by accident.
/// `new_code` is the hash of the new code, which anyone can fetch from the network and read.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Repotted {
    #[topic]
    pub gardener: Address,
    pub new_code: BytesN<32>,
}

/// Announced when the gardener throws the key away. From then on the tree's code can never change.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Sealed {
    #[topic]
    pub gardener: Address,
}

/// Announced every time a star goes up, so anyone listening to the chain can hear the tree grow.
///
/// It says everything the star says. Somebody who kept every twinkle could draw the whole tree again from
/// those alone, without asking the contract for anything: who, where, what colour and what words. (When is
/// stamped on every announcement by the ledger itself.)
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Twinkle {
    #[topic]
    pub author: Address,
    pub place: u32,
    pub glow: u32,
    pub greeting: String,
}

/// Announced every time somebody brightens a star. `shine` is how bright the star is afterwards, so the
/// latest gleam for a place always carries the current count.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Gleam {
    #[topic]
    pub admirer: Address,
    pub place: u32,
    pub shine: u32,
}

/// What you get instead of a star when something is off. Everybody knows what coal in the stocking means.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Coal {
    /// The tree has branches 0 to 999. That one is in the neighbour's garden.
    NoSuchBranch = 1,
    /// Somebody's star already hangs there. Pick another branch.
    BranchTaken = 2,
    /// This wallet has a star already. One each, so there is tree left for everyone.
    OneStarEach = 3,
    /// Fewer than 3 bytes. Speak up!
    TooQuiet = 4,
    /// More than 140 bytes. Save some for the Christmas card.
    TooChatty = 5,
    /// Starlight comes in 0 to 5. Nobody stocks that colour.
    UnknownGlow = 6,
    /// Not one tidy line of real text: broken bytes, control or invisible characters, direction tricks,
    /// stray or fancy spaces, a pile-up of accents, or nothing to see at all.
    Scribble = 7,
    /// A word from the naughty list. Santa reads everything, and so does this contract.
    Naughty = 8,
    /// Links, email addresses and Stellar addresses. This is a tree, not a noticeboard. (No need to sign
    /// your star, either: your address is on it already.)
    NoAdverts = 9,
    /// That looks like a Stellar secret key. Never, ever hang one of those in public.
    KeepYourSecrets = 10,
    /// All 1,000 branches are taken. What a tree.
    TreeIsFull = 11,
    /// The season has closed. The tree stays, but no new stars go up.
    SeasonIsOver = 12,
    /// The season has not opened yet. The elves are still untangling the lights.
    TooEarly = 13,
    /// Only on planting day: the season ends before it begins, or is over already, or is centuries away
    /// (that last one usually means milliseconds where seconds were wanted).
    CalendarUpsideDown = 14,
    /// The key to the potting shed was thrown away. This code is the tree's last, and there is no gardener
    /// left to ask.
    SealedForGood = 15,
    /// Nothing hangs on that branch. There is no brightening thin air.
    BareBranch = 16,
    /// That is your own star. Brightening it yourself is laughing at your own joke.
    NotYourOwn = 17,
    /// This wallet has brightened that star already. Once is plenty; the star heard you the first time.
    OnceIsPlenty = 18,
}

// ---------------------------------------------------------------------------------------------------------
//  The tree itself.
// ---------------------------------------------------------------------------------------------------------

#[contract]
pub struct ArborStellaris;

#[contractimpl]
impl ArborStellaris {
    /// Plants the tree. Runs once, when the contract is deployed, and never again.
    ///
    /// `gardener` is whoever is doing the planting: the very account that deploys the contract, and it has
    /// to sign. (Name anybody else and the planting fails, so nobody is made gardener behind their back.)
    ///
    /// `first_call` and `last_call` set the season: stars may go up from the first instant until just
    /// before the second. Both are in seconds since 1970, UTC, the way the ledger tells the time. To open
    /// straight away, give a `first_call` that has already passed.
    ///
    /// `greeting` is what the star at the very top (place 0) says, to everybody. It goes up now, in the
    /// gardener's name, whatever the calendar says, so the crown is never up for grabs. The elf proofreads
    /// it like any other. Fair is fair.
    ///
    /// These are the gardener's only decisions about the tree, and this is the only day to make them. The
    /// gardener also leaves with the key to the potting shed: see `upgrade` and `seal`.
    pub fn __constructor(
        env: Env,
        gardener: Address,
        first_call: u64,
        last_call: u64,
        greeting: String,
    ) -> Result<(), Coal> {
        gardener.require_auth();

        let now = env.ledger().timestamp();
        let too_far = now.saturating_add(A_SENSIBLE_WAIT);
        if first_call >= last_call || last_call <= now || last_call > too_far {
            return Err(Coal::CalendarUpsideDown);
        }
        proofread(&greeting)?;

        let season = Season {
            first_call,
            last_call,
        };
        env.storage().instance().set(&Shelf::Season, &season);
        env.storage().instance().set(&Shelf::Gardener, &gardener);
        hang(&env, gardener, THE_TOP, 0, greeting)?;
        Ok(())
    }

    /// Who holds the key to the potting shed: the one address that may replace the tree's code. Nobody,
    /// once the key has been thrown away.
    pub fn gardener(env: Env) -> Option<Address> {
        env.storage().instance().get(&Shelf::Gardener)
    }

    /// Repots the tree: replaces its code with new code, which must already be uploaded to the network
    /// and is named here by its hash.
    ///
    /// Only the gardener may, and has to sign. The tree keeps its address and every star on it; what
    /// changes is the code that reads and writes them, from the next call on. So this can mend a fault,
    /// and it could equally do harm: new code is not bound by anything this code promises. That is why
    /// each repotting is announced (`Repotted`), why the new code's hash is public, and why the key can
    /// be thrown away (`seal`).
    pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) -> Result<(), Coal> {
        let gardener = Self::gardener(env.clone()).ok_or(Coal::SealedForGood)?;
        gardener.require_auth();

        Repotted {
            gardener,
            new_code: new_wasm_hash.clone(),
        }
        .publish(&env);
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(new_wasm_hash));
        Ok(())
    }

    /// Throws the key to the potting shed away. For good: there is no spare, and no way to cut a new one.
    ///
    /// Only the gardener may, and has to sign. Afterwards `upgrade` refuses everybody, `gardener`
    /// answers "nobody", and the tree's code is fixed forever. A good thing to do once the tree has stood
    /// a while without trouble, and not a moment before.
    pub fn seal(env: Env) -> Result<(), Coal> {
        let gardener = Self::gardener(env.clone()).ok_or(Coal::SealedForGood)?;
        gardener.require_auth();

        env.storage().instance().remove(&Shelf::Gardener);
        Sealed { gardener }.publish(&env);
        Ok(())
    }

    /// Hang a star on the tree.
    ///
    /// `author` signs for it, `place` is the branch (0 to 999), `glow` the starlight (0 amber, 1 ivory,
    /// 2 frost, 3 ember, 4 spruce, 5 plum) and `greeting` one tidy line of 3 to 140 bytes.
    ///
    /// Returns how many stars are on the tree now, yours included.
    pub fn chart(
        env: Env,
        author: Address,
        place: u32,
        glow: u32,
        greeting: String,
    ) -> Result<u32, Coal> {
        // No hanging stars in somebody else's name.
        author.require_auth();

        check_the_calendar(&env)?;
        if place >= BRANCHES {
            return Err(Coal::NoSuchBranch);
        }
        if glow >= GLOWS {
            return Err(Coal::UnknownGlow);
        }
        proofread(&greeting)?;

        hang(&env, author, place, glow, greeting)
    }

    /// The star on one branch, or nothing if the branch is bare.
    pub fn star(env: Env, place: u32) -> Option<Star> {
        env.storage().persistent().get(&Shelf::Star(place))
    }

    /// The stars on a run of branches, starting at `from` and looking at up to `how_many` of them
    /// (never more than 25 at a time). Bare branches are skipped, so the list can come back short or empty.
    /// To read the whole tree, ask for 0, then 25, then 50, and so on.
    pub fn stars(env: Env, from: u32, how_many: u32) -> Vec<Star> {
        let shelf = env.storage().persistent();
        let mut found = Vec::new(&env);
        for place in from..the_end_of(from, how_many) {
            if let Some(star) = shelf.get::<_, Star>(&Shelf::Star(place)) {
                found.push_back(star);
            }
        }
        found
    }

    /// The branch a wallet's star hangs on, or nothing if it has not hung one.
    pub fn star_of(env: Env, author: Address) -> Option<u32> {
        env.storage().persistent().get(&Shelf::StarOf(author))
    }

    /// Brighten somebody's star: the tree's way of saying "that one warmed my heart".
    ///
    /// `admirer` signs for it, and `place` is the branch the star hangs on. Each wallet may brighten each
    /// star once, and never its own. Like a star, it is for good: there is no dimming one again. It works
    /// while the season is open, the same as hanging stars, and you need no star of your own to do it.
    ///
    /// Returns how bright the star is now: how many wallets have brightened it, yours included.
    pub fn brighten(env: Env, admirer: Address, place: u32) -> Result<u32, Coal> {
        // No applauding in somebody else's name.
        admirer.require_auth();

        check_the_calendar(&env)?;
        if place >= BRANCHES {
            return Err(Coal::NoSuchBranch);
        }
        let shelf = env.storage().persistent();
        let star: Star = shelf.get(&Shelf::Star(place)).ok_or(Coal::BareBranch)?;
        if star.author == admirer {
            return Err(Coal::NotYourOwn);
        }
        let note = Shelf::Shone(admirer.clone(), place);
        if shelf.has(&note) {
            return Err(Coal::OnceIsPlenty);
        }

        // A little brighter it goes.
        let shine = shelf
            .get::<_, u32>(&Shelf::Shine(place))
            .unwrap_or(0)
            .saturating_add(1);
        shelf.set(&Shelf::Shine(place), &shine);
        shelf.set(&note, &());

        // Paid up for a season, like a new star (see `hang`). The star itself is left as it is.
        let a_season = A_SEASON_OF_LEDGERS.min(env.storage().max_ttl());
        shelf.extend_ttl(&Shelf::Shine(place), a_season, a_season);
        shelf.extend_ttl(&note, a_season, a_season);

        Gleam {
            admirer,
            place,
            shine,
        }
        .publish(&env);

        Ok(shine)
    }

    /// How bright the star on a branch is: how many wallets have brightened it. Nobody yet, or no star
    /// there at all, is 0.
    pub fn shine(env: Env, place: u32) -> u32 {
        env.storage()
            .persistent()
            .get(&Shelf::Shine(place))
            .unwrap_or(0)
    }

    /// Whether this wallet has brightened the star on this branch.
    pub fn has_brightened(env: Env, admirer: Address, place: u32) -> bool {
        env.storage()
            .persistent()
            .has(&Shelf::Shone(admirer, place))
    }

    /// How many stars are on the tree.
    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&Shelf::HowMany).unwrap_or(0)
    }

    /// Whether new stars can go up right now: in season, and with a branch to spare.
    pub fn is_open(env: Env) -> bool {
        let season = the_season(&env);
        (season.first_call..season.last_call).contains(&env.ledger().timestamp())
            && Self::count(env) < BRANCHES
    }

    /// The house rules: the ones built into the tree, and the season its gardener chose.
    pub fn rules(env: Env) -> Rules {
        let season = the_season(&env);
        Rules {
            branches: BRANCHES,
            shortest: SHORTEST,
            longest: LONGEST,
            glows: GLOWS,
            first_call: season.first_call,
            last_call: season.last_call,
        }
    }

    /// Water the tree.
    ///
    /// Anything stored on Stellar dries out after a while unless its rent is topped up. Anyone may water,
    /// as often as they like, no signature needed: it tops up the tree itself and the stars on a run of
    /// branches (up to 25 at a time, like `stars`), with how bright each has been made, each for as long as
    /// the network allows. Whoever calls
    /// it pays, which is very much in the spirit of the season. The tree's own share is the big one, and it
    /// is due about once a day, so the first to water on any day is the most generous.
    ///
    /// Nothing is ever lost for lack of water. A dried-out star is put away, not thrown away, and can be
    /// brought back. Returns how many stars got a drink.
    pub fn water(env: Env, from: u32, how_many: u32) -> u32 {
        keep_the_lights_on(&env);
        let shelf = env.storage().persistent();
        let as_long_as_allowed = env.storage().max_ttl();
        let mut watered = 0;
        for place in from..the_end_of(from, how_many) {
            if let Some(star) = shelf.get::<_, Star>(&Shelf::Star(place)) {
                shelf.extend_ttl(&Shelf::Star(place), as_long_as_allowed, as_long_as_allowed);
                shelf.extend_ttl(
                    &Shelf::StarOf(star.author),
                    as_long_as_allowed,
                    as_long_as_allowed,
                );
                if shelf.has(&Shelf::Shine(place)) {
                    shelf.extend_ttl(&Shelf::Shine(place), as_long_as_allowed, as_long_as_allowed);
                }
                watered += 1;
            }
        }
        watered
    }
}

/// The season the gardener chose. A tree nobody planted has no season at all, so it never opens.
fn the_season(env: &Env) -> Season {
    env.storage()
        .instance()
        .get(&Shelf::Season)
        .unwrap_or(Season {
            first_call: u64::MAX,
            last_call: 0,
        })
}

/// Stars go up, and get brightened, only in season. Otherwise it is coal, and which lump says why.
fn check_the_calendar(env: &Env) -> Result<(), Coal> {
    let now = env.ledger().timestamp();
    let season = the_season(env);
    if now < season.first_call {
        return Err(Coal::TooEarly);
    }
    if now >= season.last_call {
        return Err(Coal::SeasonIsOver);
    }
    Ok(())
}

/// Puts a star on the tree, once it is settled that it may go up. `chart` and the planting both end here.
fn hang(env: &Env, author: Address, place: u32, glow: u32, greeting: String) -> Result<u32, Coal> {
    let shelf = env.storage().persistent();
    let already_up: u32 = env.storage().instance().get(&Shelf::HowMany).unwrap_or(0);
    if already_up >= BRANCHES {
        return Err(Coal::TreeIsFull);
    }
    if shelf.has(&Shelf::StarOf(author.clone())) {
        return Err(Coal::OneStarEach);
    }
    if shelf.has(&Shelf::Star(place)) {
        return Err(Coal::BranchTaken);
    }

    // Up it goes.
    let star = Star {
        place,
        author: author.clone(),
        greeting: greeting.clone(),
        glow,
        charted_at: env.ledger().timestamp(),
    };
    shelf.set(&Shelf::Star(place), &star);
    shelf.set(&Shelf::StarOf(author.clone()), &place);
    env.storage()
        .instance()
        .set(&Shelf::HowMany, &(already_up + 1));

    // Make sure the star is paid up for a season. On the main network a new star already is, so this
    // adds nothing to the bill; on the test network, where things dry out within a week, it saves a
    // lot of watering. The tree itself is not topped up here: that bill can be a big one, and it would
    // land on whoever happened to come by next. Keeping the tree alive is what `water` is for.
    let a_season = A_SEASON_OF_LEDGERS.min(env.storage().max_ttl());
    shelf.extend_ttl(&Shelf::Star(place), a_season, a_season);
    shelf.extend_ttl(&Shelf::StarOf(author.clone()), a_season, a_season);

    Twinkle {
        author,
        place,
        glow,
        greeting,
    }
    .publish(env);

    Ok(already_up + 1)
}

/// Where a run of branches stops: no more than an armful, and never past the bottom of the tree.
fn the_end_of(from: u32, how_many: u32) -> u32 {
    from.saturating_add(how_many.min(ARMFUL)).min(BRANCHES)
}

/// Tops up the rent on the contract itself, whenever it has less than the maximum minus a day left.
fn keep_the_lights_on(env: &Env) {
    let as_long_as_allowed = env.storage().max_ttl();
    env.storage().instance().extend_ttl(
        as_long_as_allowed.saturating_sub(A_DAY_OF_LEDGERS),
        as_long_as_allowed,
    );
}

// ---------------------------------------------------------------------------------------------------------
//  The proofreading elf.
//
//  Reads every greeting before it goes up. It is strict about tidiness and has a list of words it will not
//  hang on a Christmas tree. It is an elf, not a mind reader: it catches the obvious, in a handful of
//  languages, and a determined grinch can still out-spell it. The web page runs a fussier check first; this
//  one is here for people who skip the page and talk to the contract directly.
//
//  It only ever says no. It never edits a greeting, because nobody should sign one thing and get another.
// ---------------------------------------------------------------------------------------------------------

/// Whole words the elf refuses. Lower-case, hats off (é is e), and й and ё written as и and е, because that
/// is how the elf reads them.
///
/// The hats the elf takes off are the western ones (see `read_plainly`). The rest stay on, on purpose:
/// with every hat off, the Polish "spić" (to drink up) and the Slovenian "špic" (a peak) would read as an
/// English slur, the Czech "hůře" (worse) as a German insult, and the Turkish "sıkık" (tight) as something
/// that is not tight at all. So a word that is only spelled properly with such a hat is listed with it
/// on, next to its bare-headed twin: "jebać", "amınakoyım".
///
/// This list is part of the tree's code. Nobody can overrule the elf, and the only way to change the
/// list is to repot the whole tree (see `upgrade`), which is not done lightly and cannot be done at all
/// once the key is thrown away. So it is kept to words that are rude in their own language and innocent
/// in no other. Left out on purpose, among others:
/// "ass" (the donkey in the stable), "slut" and "sluts" (Swedish: the end, at last), "skank" (Swedish
/// "skänk", a gift), "pute" (Norwegian for pillow), "fick" (Swedish for "got"), "suka" (Indonesian for
/// "like"), "kkk" (how Brazil laughs), "porn" (a Thai name), "amk" (a Finnish college), "kys" (Danish for
/// kiss), and "cock", "dick", "gook", "kike", "dyke" and "randi", which are birds or people's names.
#[rustfmt::skip]
const NAUGHTY: &[&str] = &[
    // English
    "fuck", "fucks", "fucked", "fucker", "fuckers", "fuckin", "fucking", "fck", "fuk", "fuq", "phuck",
    "wtf", "stfu", "gtfo", "shit", "shits", "shitty", "sht", "bullshit", "horseshit", "dipshit", "batshit",
    "apeshit", "bitch", "bitches", "biatch", "cunt", "cunts", "twat", "twats", "asshole", "assholes",
    "arsehole", "arseholes", "asshat", "asswipe", "arsewipe", "bastard", "bastards", "wanker", "wankers",
    "wank", "wanking", "tosser", "tossers", "bollocks", "bellend", "douchebag", "jerkoff", "whore",
    "whores", "slutty", "dickhead", "dickheads", "cocksucker", "cocksuckers", "jackass", "dumbass",
    "retarded", "pussy", "pussies", "dildo", "jizz", "blowjob", "blowjobs", "handjob", "cumshot", "porno",
    "rapist", "rapists", "pedophile", "pedophiles", "paedophile", "paedophiles",
    // Slurs and hate
    "nigger", "niggers", "nigga", "niggas", "sandnigger", "faggot", "faggots", "tranny", "trannies",
    "shemale", "poofter", "kikes", "chink", "chinks", "gooks", "spic", "spics", "wetback", "wetbacks",
    "beaner", "beaners", "raghead", "ragheads", "towelhead", "wog", "wogs", "golliwog", "darkie",
    "darkies", "jigaboo", "gyppo", "pikey", "pikeys", "libtard", "spaz", "mongoloid", "nazi", "nazis",
    "hitler",
    // Spanish, Portuguese
    "mierda", "puta", "putas", "joder", "gilipollas", "cabron", "pendejo", "pendejos", "hijueputa",
    "hijoputa", "hijodeputa", "maricon", "maricones", "chingada", "chingado", "chingar", "culero",
    "malparido", "malparida", "conchetumare", "caralho", "foda", "fodase", "fodido", "buceta", "merda",
    "filhodaputa", "viado", "cuzao", "arrombado", "punheta", "xoxota", "vadia", "piroca",
    // French
    "merde", "putain", "salope", "salaud", "salopard", "connard", "connasse", "encule", "enculer",
    "couilles", "niquer", "gouine", "bougnoule", "youpin",
    // German
    "scheisse", "scheiss", "arschloch", "fotze", "votze", "hurensohn", "hure", "nutte", "schlampe",
    "wichser", "wixer", "ficken", "ficker", "gefickt", "schwuchtel", "missgeburt", "spast", "kanake",
    // Italian
    "cazzo", "vaffanculo", "fanculo", "stronzo", "stronza", "puttana", "zoccola", "mignotta", "minchia",
    "coglione", "coglioni", "frocio", "ricchione", "bastardo", "porcodio",
    // Polish
    "kurwa", "kurwy", "chuj", "jebac", "jebać", "jebany", "jebana", "pizda", "dziwka", "cwel",
    // Dutch, Turkish
    "klootzak", "godverdomme", "godver", "hoer", "neuken", "kankerlijer", "kutwijf", "siktir", "orospu",
    "sikerim", "sikeyim", "sikik", "yarrak", "yarak", "gavat", "pezevenk", "ibne", "kahpe", "aminakoyim",
    "amınakoyım",
    // Russian, and Russian in borrowed letters
    "сука", "суки", "сучка", "хуи", "хуя", "пизда", "блять", "блядь", "бля", "ебать", "ебаныи",
    "уебок", "уебки", "уебище", "долбоеб", "дохуя", "нихуя", "нахуя", "гандон", "гондон", "залупа",
    "чмо", "педик", "педики", "хач", "жид", "жиды", "хохол", "хохлы",
    "blyat", "blyad", "cyka", "pizdec", "pidor", "pidoras", "mudak", "nahuy",
];

/// A word is refused if it starts with one of these. (Only a start, never a middle, for the Russian ones:
/// "хлеба" is bread, "неба" is sky and "застрахуй" is good advice about insurance.)
#[rustfmt::skip]
const NAUGHTY_STARTS: &[&str] = &[
    "shit", "bitch", "cunt", "chuj", "orospu",
    "бляд", "блят", "ебан", "ебал", "ебат", "ебл", "заеб", "выеб", "наеб", "охуе", "хуе", "хуи",
    "нахуи", "похуи", "мудак", "мудил", "пидор", "пидар", "шлюх", "говн",
];
/// ...or ends with one of these (nothing ending in "shit": Rakshit and Dikshit are perfectly nice names)...
const NAUGHTY_ENDS: &[&str] = &["bitch", "fucker", "fuckers", "fcker", "fckers"];
/// ...or has one of these anywhere inside.
const NAUGHTY_MIDDLES: &[&str] = &["fuck", "kurw", "jeban", "pierdol", "pierdal", "пизд"];
/// Mushrooms are allowed on the tree.
const ACTUALLY_FINE: &[&str] = &["shiitake", "shitake"];
/// Two words that are refused when they turn up side by side.
#[rustfmt::skip]
const NAUGHTY_PAIRS: &[(&str, &str)] = &[
    ("kill", "yourself"), ("kill", "urself"), ("hang", "yourself"), ("heil", "hitler"), ("sieg", "heil"),
    ("white", "power"), ("suck", "my"), ("piss", "off"), ("blow", "job"), ("fick", "dich"),
    ("nique", "ta"), ("porco", "dio"), ("dio", "cane"),
];
/// Endings that make "something.ending" look like a web address.
#[rustfmt::skip]
const SHOP_SIGNS: &[&[u8]] = &[
    b"com", b"net", b"org", b"io", b"xyz", b"gg", b"ly", b"cc", b"ru", b"cn", b"uk", b"app", b"dev",
    b"info", b"finance", b"exchange", b"top", b"shop", b"online", b"site", b"store", b"click", b"icu",
    b"cyou", b"sbs", b"cfd", b"vip", b"bond", b"buzz",
];
/// Dead giveaways of a link.
const LINK_BAIT: &[&[u8]] = &[b"http://", b"https://", b"www.", b"t.me/"];

/// Reads a greeting and either waves it through or hands back the right lump of coal.
fn proofread(greeting: &String) -> Result<(), Coal> {
    let length = greeting.len();
    if length > LONGEST {
        return Err(Coal::TooChatty);
    }
    // Copy the greeting out of the ledger's keeping so the elf can hold it up to the light.
    let mut paper = [0u8; LONGEST as usize];
    let ink = &mut paper[..length as usize];
    greeting.copy_into_slice(ink);
    read_closely(ink)
}

/// The reading itself, once the greeting is on the elf's desk as plain bytes.
fn read_closely(ink: &[u8]) -> Result<(), Coal> {
    if ink.len() < SHORTEST as usize {
        return Err(Coal::TooQuiet);
    }
    if ink.len() > LONGEST as usize {
        return Err(Coal::TooChatty);
    }

    // Real writing only: bytes that do not spell text are a scribble.
    let text = core::str::from_utf8(ink).map_err(|_| Coal::Scribble)?;

    // One tidy line, written in ink everybody can see. No control characters (that includes line breaks),
    // nothing invisible, nothing that flips the direction of the text to disguise it, no space but the
    // plain one, none of those at either end and no two in a row.
    let mut before = ' ';
    let mut stacked = 0;
    let mut anything_to_see = false;
    // The invisible letters after a 🏴, noted down as they go by, to see whether they spell a real flag.
    let mut flag = [0u8; FLAG_LETTERS];
    let mut flag_letters = 0;
    for letter in text.chars() {
        if is_a_flag_tag(letter) {
            // The little invisible letters that spell out which flag a 🏴 is. Welcome right after one, and
            // nowhere else, and no more of them than a flag needs.
            if (before != '🏴' && flag_letters == 0) || flag_letters == FLAG_LETTERS {
                return Err(Coal::Scribble);
            }
            flag[flag_letters] = (letter as u32 - 0xE0000) as u8;
            flag_letters += 1;
            before = letter;
            continue;
        }
        // Anything else means the flag is finished, and it had better be one of the three that exist.
        // Otherwise those invisible letters could spell out anything at all, unseen.
        if flag_letters > 0 {
            if !is_a_real_flag(&flag[..flag_letters]) {
                return Err(Coal::Scribble);
            }
            flag_letters = 0;
        }
        if is_hushed(letter) {
            // Accents and emoji glue are fine in moderation. A tower of them is not.
            stacked += 1;
            if stacked > 3 {
                return Err(Coal::Scribble);
            }
            // It leaves no mark, so it does not count as what came "before" the next letter either.
            continue;
        }
        if letter.is_control() || is_invisible_ink(letter) || (letter == ' ' && before == ' ') {
            return Err(Coal::Scribble);
        }
        if is_a_tall_hat(letter) {
            // The same goes for the marks other alphabets stack on their letters. They are allowed one
            // more, because honest Hebrew can need four.
            stacked += 1;
            if stacked > 4 {
                return Err(Coal::Scribble);
            }
        } else {
            stacked = 0;
        }
        anything_to_see |= letter != ' ';
        before = letter;
    }
    if flag_letters > 0 && !is_a_real_flag(&flag[..flag_letters]) {
        return Err(Coal::Scribble);
    }
    if before == ' ' || !anything_to_see {
        return Err(Coal::Scribble);
    }

    if let Some(coal) = key_or_address(ink) {
        return Err(coal);
    }

    let mut small = [0u8; LONGEST as usize];
    let small = &mut small[..ink.len()];
    for (to, from) in small.iter_mut().zip(ink.iter()) {
        *to = from.to_ascii_lowercase();
    }
    if smells_like_an_advert(small) {
        return Err(Coal::NoAdverts);
    }

    if has_naughty_words(text) {
        return Err(Coal::Naughty);
    }
    Ok(())
}

/// Characters that take up no room, or look like nothing, or like a space that is not the plain one. They
/// are how a rude word gets split in two without anybody seeing the join, and how a star ends up blank.
/// Also here: characters with no agreed meaning at all, which every screen draws differently.
fn is_invisible_ink(letter: char) -> bool {
    matches!(
        letter,
        // Spaces in disguise, and hyphens and joiners that do not show.
        '\u{A0}' | '\u{AD}' | '\u{61C}' | '\u{1680}' | '\u{2000}'..='\u{200B}'
        // Direction marks and overrides, line and paragraph breaks, invisible operators.
        | '\u{200E}' | '\u{200F}' | '\u{2028}'..='\u{202F}' | '\u{205F}'..='\u{206F}'
        // Letters that are deliberately blank.
        | '\u{115F}' | '\u{1160}' | '\u{17B4}' | '\u{17B5}' | '\u{180B}'..='\u{180F}'
        | '\u{2800}' | '\u{3000}' | '\u{3164}' | '\u{FFA0}'
        // Byte-order marks, annotation marks and other things that belong to machines.
        | '\u{FEFF}' | '\u{FFF0}'..='\u{FFFC}' | '\u{1D173}'..='\u{1D17A}'
        // Invisible tags and selectors that are not part of a flag.
        | '\u{E0000}'..='\u{E001F}' | '\u{E0080}'..='\u{E0FFF}'
        // Private-use characters: no agreed meaning, so anything could be hiding there.
        | '\u{E000}'..='\u{F8FF}' | '\u{F0000}'..='\u{10FFFF}'
    )
}

/// Characters that are allowed but make no mark of their own: accents that sit on the letter before them
/// (the everyday ones, and the rarer sets that can be put on any letter, Latin and Cyrillic included), and
/// the glue and selectors that emoji and some scripts need. The elf lets them through, three in a row at
/// most, and then reads the greeting as if they were not there, so they cannot be used to hide a word from
/// the list.
fn is_hushed(letter: char) -> bool {
    matches!(
        letter,
        '\u{300}'..='\u{36F}' | '\u{483}'..='\u{489}' | '\u{1AB0}'..='\u{1AFF}'
        | '\u{1DC0}'..='\u{1DFF}' | '\u{20D0}'..='\u{20FF}' | '\u{FE20}'..='\u{FE2F}'
        | '\u{200C}' | '\u{200D}' | '\u{FE00}'..='\u{FE0F}'
    )
}

/// The marks Hebrew, Arabic, Thai and Lao writing puts above and below its letters: vowels, tones and the
/// like. A letter honestly wears one to three of them, four at a pinch. Piled up by the dozen they climb
/// out of their own line and scribble over the neighbours' greetings, so the elf counts them.
///
/// Only these four: they are the ones the pilers reach for. Other alphabets stack their letters deeper as
/// a matter of course, and the elf does not want to count wrong in a script it cannot read.
fn is_a_tall_hat(letter: char) -> bool {
    matches!(
        letter,
        // Hebrew points and accents.
        '\u{591}'..='\u{5BD}' | '\u{5BF}' | '\u{5C1}' | '\u{5C2}' | '\u{5C4}' | '\u{5C5}' | '\u{5C7}'
        // Arabic vowel marks and the small signs that go with them.
        | '\u{610}'..='\u{61A}' | '\u{64B}'..='\u{65F}' | '\u{670}' | '\u{6D6}'..='\u{6DC}'
        | '\u{6DF}'..='\u{6E4}' | '\u{6E7}' | '\u{6E8}' | '\u{6EA}'..='\u{6ED}'
        | '\u{8D3}'..='\u{8E1}' | '\u{8E3}'..='\u{8FF}'
        // Thai and Lao vowels and tone marks.
        | '\u{E31}' | '\u{E34}'..='\u{E3A}' | '\u{E47}'..='\u{E4E}'
        | '\u{EB1}' | '\u{EB4}'..='\u{EBC}' | '\u{EC8}'..='\u{ECE}'
    )
}

/// The invisible letters that follow a 🏴 to say which flag it is.
fn is_a_flag_tag(letter: char) -> bool {
    matches!(letter, '\u{E0020}'..='\u{E007F}')
}

/// How many invisible letters a flag is spelled with: five, and one that says "that is all".
const FLAG_LETTERS: usize = 6;

/// Whether the invisible letters after a 🏴 spell one of the flags there are: England, Scotland, Wales.
/// (Spelled as the letters themselves, each minus its cloak of invisibility.)
fn is_a_real_flag(spelled: &[u8]) -> bool {
    matches!(spelled, b"gbeng\x7f" | b"gbsct\x7f" | b"gbwls\x7f")
}

/// Looks for Stellar keys and addresses. They are runs of exactly 56 characters from A-Z and 2-7 (69 for
/// the long kind of address), standing on their own, and they start in a telling way: S for a secret key,
/// G, C or M for an address, then one of A to D. So "HOHOHO" twenty-eight times over is still just laughing.
///
/// A secret key is also looked for inside a longer run, in case it was pasted hard up against something
/// else ("MYKEYIS" and then the key). In there, starting the right way is not enough to go on: plenty of
/// shouting has an S and an A side by side ("MERRYCHRISTMASAND..."). So the 56 characters have to add up
/// the way a real key's do (see `is_a_real_secret`).
fn key_or_address(ink: &[u8]) -> Option<Coal> {
    let mut found = None;
    for run in ink.split(|byte| !(byte.is_ascii_uppercase() || (b'2'..=b'7').contains(byte))) {
        let telling = matches!(run.get(1), Some(b'A'..=b'D'));
        match (run.len(), run.first()) {
            // A secret key is the worst thing to find, so it wins over anything else in the greeting.
            (56, Some(b'S')) if telling => return Some(Coal::KeepYourSecrets),
            (56, Some(b'G' | b'C')) | (69, Some(b'M')) if telling => found = Some(Coal::NoAdverts),
            (57.., _) => {
                let hiding = run.windows(56).any(|stretch| {
                    stretch[0] == b'S'
                        && matches!(stretch[1], b'A'..=b'D')
                        && is_a_real_secret(stretch)
                });
                if hiding {
                    return Some(Coal::KeepYourSecrets);
                }
            }
            _ => {}
        }
    }
    found
}

/// Whether 56 characters are a secret key that could really open a wallet, not just something shaped
/// like one. Stellar packs a key as 35 bytes, five bits to a character: a marker, the 32 bytes of the key,
/// and two bytes of sums over the rest. Capitals strung together by chance get the sums right about once
/// in 65,536 tries, so shouting is safe and a real key is not.
fn is_a_real_secret(key: &[u8]) -> bool {
    if key.len() != 56 {
        return false;
    }
    let mut unpacked = [0u8; 35];
    let (mut bits, mut waiting, mut at) = (0u32, 0, 0);
    for &letter in key {
        let five = match letter {
            b'A'..=b'Z' => letter - b'A',
            b'2'..=b'7' => letter - b'2' + 26,
            _ => return false,
        };
        // Only the newest dozen bits are ever looked at; older ones are left to fall off the far end.
        bits = (bits << 5) | u32::from(five);
        waiting += 5;
        if waiting >= 8 && at < unpacked.len() {
            waiting -= 8;
            unpacked[at] = (bits >> waiting) as u8;
            at += 1;
        }
    }
    if at != unpacked.len() {
        return false;
    }
    // The sums: sixteen bits, worked out the way Stellar does (it calls them CRC16-XModem).
    let mut sums: u16 = 0;
    for &byte in &unpacked[..33] {
        sums ^= u16::from(byte) << 8;
        for _ in 0..8 {
            sums = if sums & 0x8000 != 0 {
                (sums << 1) ^ 0x1021
            } else {
                sums << 1
            };
        }
    }
    sums == u16::from_le_bytes([unpacked[33], unpacked[34]])
}

/// Links, things shaped like web addresses, and email addresses. `small` is the greeting in lower case.
fn smells_like_an_advert(small: &[u8]) -> bool {
    for bait in LINK_BAIT {
        if small.windows(bait.len()).any(|window| window == *bait) {
            return true;
        }
    }
    let wordy = |byte: &u8| byte.is_ascii_alphanumeric() || *byte == b'_';
    for (at, &byte) in small.iter().enumerate() {
        let (left, right) = (&small[..at], &small[at + 1..]);
        // "something.com": two or more address characters, a dot, then a known ending that stops there.
        if byte == b'.' {
            let name = left
                .iter()
                .rev()
                .take_while(|b| b.is_ascii_alphanumeric() || **b == b'-')
                .count();
            let ends_like_a_shop = SHOP_SIGNS
                .iter()
                .any(|sign| right.starts_with(sign) && !right.get(sign.len()).is_some_and(wordy));
            if name >= 2 && ends_like_a_shop {
                return true;
            }
        }
        // "someone@somewhere.xx": something before the @, then a dot with at least two characters after it.
        if byte == b'@' && left.last().is_some_and(|b| *b != b' ' && *b != b'@') {
            let rest = right
                .iter()
                .position(|b| *b == b' ' || *b == b'@')
                .map_or(right, |stop| &right[..stop]);
            let dotted = rest
                .iter()
                .enumerate()
                .any(|(i, b)| *b == b'.' && i >= 1 && rest.len() - i > 2);
            if dotted {
                return true;
            }
        }
    }
    false
}

/// How the elf reads one letter: lower case, hats off, and digits the way cheeky spellers mean them
/// ("sh1t" fools nobody). Anything else comes back as it was.
fn read_plainly(letter: char) -> char {
    let lower = match letter {
        'A'..='Z' | 'À'..='Ö' | 'Ø'..='Þ' | 'А'..='Я' => {
            char::from_u32(letter as u32 + 32).unwrap_or(letter)
        }
        'Ё' => 'ё',
        // The Turkish capital İ is a plain i that kept its dot on.
        'İ' => 'i',
        'Ÿ' => 'ÿ',
        // Further along the Latin shelf (Ā to ž) capitals and small letters take turns, the capital
        // first: Ć then ć, Ł then ł. In two stretches of it the small one has the even number, in the
        // other two the odd one. These letters are made small and no more: their hats stay on.
        'Ā'..='ķ' | 'Ŋ'..='ŷ' if (letter as u32).is_multiple_of(2) => next_letter(letter),
        'Ĺ'..='ň' | 'Ź'..='ž' if !(letter as u32).is_multiple_of(2) => next_letter(letter),
        _ => letter,
    };
    match lower {
        '0' => 'o',
        '1' => 'i',
        '3' => 'e',
        '4' | '@' => 'a',
        '5' | '$' => 's',
        '7' => 't',
        'à' | 'á' | 'â' | 'ã' | 'ä' | 'å' => 'a',
        'ç' => 'c',
        'è' | 'é' | 'ê' | 'ë' => 'e',
        'ì' | 'í' | 'î' | 'ï' => 'i',
        'ñ' => 'n',
        'ò' | 'ó' | 'ô' | 'õ' | 'ö' | 'ø' => 'o',
        'ù' | 'ú' | 'û' | 'ü' => 'u',
        'ý' | 'ÿ' => 'y',
        'й' => 'и',
        'ё' => 'е',
        _ => lower,
    }
}

/// The letter that comes right after this one.
fn next_letter(letter: char) -> char {
    char::from_u32(letter as u32 + 1).unwrap_or(letter)
}

/// Part of a word, as far as the elf is concerned: a letter of the two alphabets its list is written in.
/// That is Latin (a to z, with or without hats, and the extra letters of the many languages that use it)
/// and Cyrillic.
///
/// Everything else ends a word: punctuation of every kind, curly or straight, emoji, symbols, and the
/// letters of alphabets the elf has no list for. So a rude word does not get past by leaning on a
/// “quote”, trailing off… or hugging a 🎄.
fn is_wordy(letter: char) -> bool {
    matches!(
        letter,
        'a'..='z' | 'À'..='Ö' | 'Ø'..='ö' | 'ø'..='\u{2AF}' | '\u{400}'..='\u{52F}'
        | '\u{1E00}'..='\u{1EFF}'
    )
}

/// Goes through the greeting word by word, looking for anything on the naughty list.
fn has_naughty_words(text: &str) -> bool {
    // Rewrite it plainly: words in lower case with one space between them. The plain copy never needs more
    // room than the greeting did, because every letter is read as something the same size or smaller.
    let mut plain = [0u8; LONGEST as usize];
    let mut written = 0;
    let mut letters = text
        .chars()
        .filter(|letter| !is_hushed(*letter) && !is_a_flag_tag(*letter));
    while let Some(letter) = letters.next() {
        let next_is_a_letter = letters
            .clone()
            .next()
            .is_some_and(|next| is_wordy(read_plainly(next)));
        let mid_word = written > 0 && plain[written - 1] != b' ' && next_is_a_letter;
        // Dots, dashes and stars wedged inside a word are a disguise ("f.u.c.k"), so they are ignored.
        if mid_word && matches!(letter, '.' | '-' | '_' | '*') {
            continue;
        }
        // So is an exclamation mark standing in for an i ("sh!t").
        let read = if mid_word && letter == '!' {
            'i'
        } else {
            read_plainly(letter)
        };
        if read == 'ß' {
            plain[written] = b's';
            plain[written + 1] = b's';
            written += 2;
        } else if is_wordy(read) {
            written += read.encode_utf8(&mut plain[written..]).len();
        } else if written > 0 && plain[written - 1] != b' ' {
            plain[written] = b' ';
            written += 1;
        }
    }

    // One sheet of scrap paper for the whole job. Fetching a clean sheet is the slowest thing the elf
    // does, so it gets exactly one.
    let mut paper = [0u8; LONGEST as usize];
    let mut previous: &[u8] = &[];
    for word in plain[..written].split(|byte| *byte == b' ') {
        if word.is_empty() {
            continue;
        }
        if is_naughty(word, &mut paper) {
            return true;
        }
        for &(first, second) in NAUGHTY_PAIRS {
            if previous == first.as_bytes() && word == second.as_bytes() {
                return true;
            }
        }
        previous = word;
    }
    false
}

/// Whether one plainly-written word is on the list, in any of the ways a word can be.
fn is_naughty(word: &[u8], paper: &mut [u8; LONGEST as usize]) -> bool {
    // Fuuuuck is still that word, so squeeze out stretched letters before comparing.
    let squeezed = squeeze(word, paper);
    let Some(first) = squeezed.first() else {
        return false;
    };

    if ACTUALLY_FINE
        .iter()
        .any(|fine| word == fine.as_bytes() || squeezed == fine.as_bytes())
    {
        return false;
    }

    // First, the quick way: is the word on the list exactly as written? One look at the first letter and
    // the length settles nearly every entry without reading it.
    for bad in NAUGHTY {
        let bad = bad.as_bytes();
        if bad.first() == Some(first) && bad.len() == word.len() && same(word, bad) {
            return true;
        }
    }
    // Then the slow way, for a listed word with letters held down. A word with no doubled letters in it
    // cannot be a stretched anything, so most words never get this far.
    if squeezed.len() < word.len() && is_a_stretched_word(word, squeezed) {
        return true;
    }
    for bad in NAUGHTY_STARTS {
        let bad = bad.as_bytes();
        if bad.first() == Some(first) && squeezed.starts_with(bad) {
            return true;
        }
    }
    for bad in NAUGHTY_ENDS {
        let bad = bad.as_bytes();
        if bad.last() == squeezed.last() && squeezed.ends_with(bad) {
            return true;
        }
    }
    for bad in NAUGHTY_MIDDLES {
        let bad = bad.as_bytes();
        let found = squeezed
            .windows(bad.len())
            .any(|window| window.first() == bad.first() && window == bad);
        if found {
            return true;
        }
    }
    false
}

/// Whether two words of the same length are the same, letter for letter. Spelled out by hand rather than
/// written as `==`, because on the network's meter this is the cheaper of the two inside a long loop.
#[inline(always)]
fn same(one: &[u8], other: &[u8]) -> bool {
    one.iter().zip(other).all(|(a, b)| a == b)
}

/// Whether `word` is anything on the list with some of its letters held down. Kept apart from the quick
/// check on purpose: measured on the real network's meter, having the two in one loop made every entry on
/// the list cost as much as the slow one.
#[inline(never)]
fn is_a_stretched_word(word: &[u8], squeezed: &[u8]) -> bool {
    NAUGHTY.iter().any(|bad| {
        let bad = bad.as_bytes();
        bad.first() == squeezed.first() && is_stretched(word, squeezed, bad)
    })
}

/// Whether `word` is `bad` with some letters held down ("fuuuck"), and not a shorter word that only
/// squeezes to the same thing ("as" is not "ass", and a "cazo" is a perfectly good saucepan).
/// `squeezed` is `word` with its stretched letters already squeezed out.
fn is_stretched(word: &[u8], squeezed: &[u8], bad: &[u8]) -> bool {
    // Squeezing never changes the last letter or makes a word longer, which rules most candidates out.
    if bad.last() != squeezed.last() || bad.len() < squeezed.len() {
        return false;
    }
    // Squeeze `bad` in the elf's head, one letter at a time, ticking the letters off against `squeezed`.
    let (mut still_to_read, mut still_to_match) = (bad, squeezed);
    let mut last: &[u8] = &[];
    while !still_to_read.is_empty() {
        let (letter, rest) = first_letter(still_to_read);
        if letter != last {
            match still_to_match.strip_prefix(letter) {
                Some(left) => still_to_match = left,
                None => return false,
            }
        }
        last = letter;
        still_to_read = rest;
    }
    still_to_match.is_empty() && count_letters(word) >= count_letters(bad)
}

/// Copies `word` onto `paper` with every run of the same letter cut down to one, and hands back the copy.
fn squeeze<'a>(word: &[u8], paper: &'a mut [u8; LONGEST as usize]) -> &'a [u8] {
    let mut kept = 0;
    let mut last: &[u8] = &[];
    let mut still_to_read = word;
    while !still_to_read.is_empty() {
        let (letter, rest) = first_letter(still_to_read);
        if letter != last {
            paper[kept..kept + letter.len()].copy_from_slice(letter);
            kept += letter.len();
        }
        last = letter;
        still_to_read = rest;
    }
    &paper[..kept]
}

/// Splits the first letter off a word. One letter can be several bytes: the first, then any that are
/// marked as "more of the same letter".
#[inline(always)]
fn first_letter(word: &[u8]) -> (&[u8], &[u8]) {
    let mut end = word.len().min(1);
    while end < word.len() && is_more_of_a_letter(word[end]) {
        end += 1;
    }
    word.split_at(end)
}

/// How many letters, rather than bytes, a word has.
#[inline(always)]
fn count_letters(word: &[u8]) -> usize {
    word.iter()
        .filter(|byte| !is_more_of_a_letter(**byte))
        .count()
}

/// In UTF-8, the second and later bytes of a letter all look like this.
#[inline(always)]
fn is_more_of_a_letter(byte: u8) -> bool {
    byte & 0b1100_0000 == 0b1000_0000
}

mod test;
