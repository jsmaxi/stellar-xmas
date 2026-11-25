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

#![no_std]
use soroban_sdk::{Env, String, Vec, contract, contractimpl, vec};

#[contract]
pub struct Contract;

// This is a sample contract.

#[contractimpl]
impl Contract {
    pub fn hello(env: Env, to: String) -> Vec<String> {
        vec![&env, String::from_str(&env, "Hello"), to]
    }
}

mod test;
