# Reward points contract: review notes

The Tellop team at Pathnomic Labs wrote this contract and its tests with Claude, Anthropic's AI, on 2026-12-01. It was reviewed the same day in three rounds, by three reviewers who did not write it: each a fresh Claude agent that took no part in writing it and had not done an earlier round (rounds 2 and 3 read the writer's fix notes and the earlier rounds' findings to check them; see "Independent review"). No person outside the team, and no outside security firm, reviewed it.

**Reviewed, not audited.** No outside security firm has checked this contract.
**Stellar's test network (Testnet) only.** Do not publish it on Mainnet. Points have no money value.

## What it promises

A club or an event gives points to its members. Only the owner gives points. Members see their points and send their own points to each other, never more than they have. The owner cannot take points back: no call moves a member's points without that member's own signature on that very call. There is no allowance, no burn, no ownership transfer, no rename and no upgrade. Points are whole numbers. Each give and each send publishes a token event.

The contract has one publish value, the owner. The points' name and short name are fixed in the code: "Club points" and "POINTS".

The points are built on OpenZeppelin's Stellar token parts (`stellar-tokens` 0.7.2, `fungible::Base`), the owner on OpenZeppelin's `ownable` and `#[only_owner]` (`stellar-access` and `stellar-macros` 0.7.2).

## Who can do what

The built contract has exactly these nine calls.

| Call | Who | When | What it does |
|---|---|---|---|
| `__constructor(owner)` | whoever publishes it, once; nobody signs | `owner` not the contract itself | Stores the owner for good, and the fixed names "Club points" and "POINTS". Points have 0 decimals. |
| `give(to, amount)` | the owner only, signing this call | amount above 0; `to` not the contract itself; the total stays at most the largest number the contract holds | Makes `amount` new points for `to`. |
| `transfer(from, to, amount)` | `from` only, signing this call | amount above 0 and at most `from`'s points; `to` not the contract itself | Moves `amount` of `from`'s own points to `to`. |
| `owner()` | anyone | any time | Read only: the owner's wallet. |
| `balance(id)` | anyone | any time | Read only: how many points `id` has (0 if never given any). |
| `total_supply()` | anyone | any time | Read only: how many points have been given in all. |
| `decimals()` | anyone | any time | Read only: always 0. |
| `name()`, `symbol()` | anyone | any time | Read only: always "Club points" and "POINTS". |

The owner is the contract's one publish value, `owner`, fixed forever: no call can change or remove it. It must be the person's own wallet address (`G...`). The constructor refuses only the contract itself (903). The names are not publish values: no publish can choose them and no call can change them.

## Refusals and their order

- `give`: the owner's signature first (`#[only_owner]` checks it before the body); then `AmountNotPositive` (900) for 0 or fewer; then `PointsToContract` (904); then OpenZeppelin's `MathOverflow` (104) above the largest total.
- `transfer`: 900; then 904; then the sender's signature (inside OpenZeppelin's `Base::transfer`); then OpenZeppelin's `InsufficientBalance` (100).
- At publish only: `OwnerIsContract` (903).
- Retired: 901 and 902 (a bad points name or short name). They went when the names stopped being publish values. No call answers them, and their numbers are not reused.
- A call signed by the wrong wallet is refused by the network's signature check, which carries no contract number.

The contract's own numbers are 900, 903 and 904, so none reads as the test money's (1 to 15), OpenZeppelin's token errors (100 and up) or OpenZeppelin's `Ownable` errors (2100 to 2102). The reads have no refusal of their own: the owner and the names are always set at publish.

On the app's page, a give of a valid amount from a wallet that is not the owner should come back from `prepareCall` as `needs-another-signature`, before anyone signs; a give of 0 or fewer comes back as `call-refused` with 900, because the simulation records the signature and stops at 900 first. The round-1 reviewer read this from `lib/stellar/contract.ts` and the order above; it was not run against the network.

## Can the owner take points back?

**No.** The writer decided this, and it is part of the specification.

- **Why:** a member's points are theirs. A take-back would let the owner empty any member's points at any time, and a member could not trust what they see. With no take-back, a member's points move only by that member's own signed send.
- **How it is kept:** the contract has no take-back, burn, clawback, allowance, ownership-transfer or upgrade call: its built program exports exactly the nine calls above, and its interface description lists exactly those nine functions. A send of a member's points signed only by the owner is refused (t14, and the built program in round 3). Nobody can burn points either: not the owner, not the member, not anyone.
- **What it costs:** a wrong give cannot be undone. If the owner gives points to the wrong member, or too many, the points stay there. The member may send points back by choice, with their own signed send. Points given never disappear, so the total only grows. Points sent to an address nobody uses, or to a contract that cannot send them, stay there for good.

## Promises and the tests that prove them

The tests are in `src/test.rs`; run them with `cargo test --locked`. There are 15. A star marks a test that a mutation control turned red: a copy of the contract with one line broken on purpose, after which the suite compiled and that test failed, and the suite passed again once the line was put back. A control that only stops the tests from compiling earns no star.

The controls, all rerun on the current source in round 3:

- The writer's M01-M26: 21 controls, all red. M06 and M07 were retired with the allowance calls, M10, M11 and M16 with the name limits; M25 and M26 are new for the fixed names.
- Round 2's V01-V14: V03 and V04 tested the retired name limits and no longer apply. Of the other twelve, nine are red; V01, V02 and V07 survived (described below the table).
- Round 3's W01-W07: five red (W01, W03-W06); W02 only stops the tests from compiling; W07 survived (below the table).

The last column names the controls that turned each test red. V13 (the constructor asks the owner to sign) turned 14 of the 15 red, all but t05, and is named only where few other controls did.

| Promise | Test | Turned red by |
|---|---|---|
| Publishing stores the owner, the fixed names "Club points" and "POINTS" (written out in the test, not read from the contract) and 0 decimals, and asks nobody to sign (checked right after publishing, before any other call); every read answers with no signature. | t01* | M13 (decimals), M25 (the name changes), M26 (the names swap), W01 (no names stored), W03 (the short name changes), V13 (the constructor asks to sign) |
| The contract cannot be its own owner (903). | t05* | M12, W05 (903 moved to a retired number) |
| The owner gives points; exactly the owner signed exactly that give; one `mint` event carries the member and the amount; a second give adds to the first. | t06* | M01, M24, V10 (no `mint` event) |
| A give of 1 point is kept; 0, -1 and the smallest number are refused (900) and change nothing. | t07* | M02, M24, W04 (900 moved to a retired number) |
| Only the owner gives: no signature, the member's own or a stranger's is refused. | t08* | M01, M24 |
| Points given or sent to the contract itself are refused (904). | t09* | M03, M15, M24, V11, W06 (904 moved to a retired number) |
| No give wraps around: one below the largest total, exactly on it, and one more is refused (104) with nothing changed. | t10* | V05 (a give capped instead of refused), M24 |
| A member sends points; exactly the sender signed; one `transfer` event carries both members and the amount; a send makes no new points. | t11* | M04, M24, V08 |
| A member sends up to their points, never more: one below, one above (100, no event, nothing moved), exactly all, then one with nothing left, and one from a wallet never given any. | t12* | V06 (a send capped instead of refused), M24 |
| A send of 0, -1 or the smallest number is refused (900); a send of 1 goes. | t13* | M02, M15, M24, W04 |
| Only the member sends their own points: no signature, another member's or the owner's signature is refused, and nothing moves. | t14* | M04, M24, V08 (no sender signature), V09 (a send to the owner without the member's signature) |
| No call burns, makes points outside `give`, takes points back, sets an allowance or moves the ownership: 18 such names, each tried with 10 value shapes and every signature granted, all refused, nothing changed. | t15* | M14, M17-M21, M23, M24, V14 (a `mint` call) |
| A page's plain wallet address reaches `give`, `transfer` and `balance`. | t16* | M24, V13 only: neither breaks how a call takes an address |
| Publishing, every give and every send keep the contract alive for 30 days, counted in the test itself; a read tops nothing up. | t17* | M05, M08, M09, M22 (7 days), V12, M24 |
| A refused call leaves no event. This proves the network's roll-back, not a line of the contract. | t18* | M02, V06 (each makes a refused call go through) and V13 (which breaks every test that publishes) only |

What t15 cannot catch: a call that exists but refuses the values t15 sends, or a call for which t15 has no fitting shape of values. A version with an owner-only `upgrade` survived it (V01: the zero hash t15 sends was never uploaded), and so did one with an owner-only rename (V02 as `set_metadata`, W07 as `rename`): t15 has no shape with text. OpenZeppelin's `Base::set_metadata` overwrites the names whenever it is called, so the names stay fixed only because no call but the constructor calls it. So "no upgrade" and "the names stay fixed" rest on the export list and the interface description (below), and on the round-3 probe of the built program, not on a test. Tellop's builders refuse any `.rs` file that names `update_current_contract_wasm` or `upgradeable`; neither kit's rules (0.7.12 and master) list a refusal of a rename, and no review ran a builder on one. Adding three text shapes and the names `rename`, `set_name` and `set_symbol` to t15 turned all three rename versions red in a round-3 copy, and left the real contract green; that change is the writer's option. A version whose 29-day top-up line moved up to just under 30 days also passed t17 (V07); the 30-day length itself is pinned.

The constructor's one input is held by the tests' compile, not by a test: a version that takes a second input again (W02) stops the test file from compiling, so the suite cannot pass with it. The interface description and the built program (below) show exactly one input.

## Checked by hand

- **Signatures on every path that changes points.** `give` requires the owner's signature (`#[only_owner]`, OpenZeppelin's `enforce_owner_auth`, before the body). `transfer` requires `from`'s signature (`from.require_auth()` inside OpenZeppelin's `Base::transfer`). No other call changes anything. The contract has no `__check_auth`, so its own address can never sign.
- **The constructor only checks and stores.** It takes one input, `owner: Address`. It refuses the contract itself (903), then `ownable::set_owner` stores the owner (it needs no signature and refuses a second set), and `Base::set_metadata` stores 0 decimals and the fixed names. A version that asked the owner to sign failed 14 of the 15 tests (t05's publish is refused at 903 before the signature).
- **No other exit.** The built contract exports exactly `__constructor`, `give`, `transfer` and six read-only calls (`owner`, `balance`, `total_supply`, `decimals`, `name`, `symbol`), and its interface description lists exactly those nine functions, with `__constructor(owner: Address)` its only publish input and its own refusals 900, 903 and 904. OpenZeppelin's ownership transfer, renounce and accept calls are not exposed, and there is no allowance, no burn, no rename and no upgrade.
- **The built program.** The round-3 reviewer loaded the built WASM (the hash under "Rebuild and compare the hash") in a test:
  - Published with one value and nothing mocked, the only signature recorded was the test publisher's for creating the contract: the constructor asked nobody to sign.
  - It answered the owner, "Club points", "POINTS", 0 decimals and a total of 0.
  - A give with no signature was refused. `give` and `transfer` with plain addresses went through.
  - A send above the points answered 100, a give of 0 answered 900, a give and a send to the contract 904, a give past the largest total 104. A send signed only by the owner was refused.
  - Fifteen names (among them `set_metadata`, `rename`, `set_name`, `set_symbol`, `upgrade`, `mint`, `burn`, `approve`, `transfer_from` and `transfer_ownership`), each tried with seven shapes of values, text among them, and every signature granted, answered exactly as a call that does not exist. The names and the owner were unchanged afterwards.
  - Publishing it as its own owner answered 903. Publishing it with the old three values, or with none, was refused.
- **Arithmetic.** The total uses `checked_add` and refuses with 104. Nothing burns, so the points of all members always add up to the total, and no member's points can pass the largest number. The release build keeps overflow checks on.
- **Storage keys.** The contract stores no record of its own. OpenZeppelin keeps `Owner`, `Meta` (the decimals and the fixed names) and `TotalSupply` in the contract's own record, and each member's `Balance` in its own long-lived record. A comment in `lib.rs` says any key added later must carry the app's own word.
- **Record lifetimes.** Publishing and every change top the contract's own record (owner, names, total and the program) up to 30 days once 29 days or fewer are left. A member's record is OpenZeppelin's: a new one starts with the network's lifetime for a new record, and a change that touches it with 29 days or fewer left tops it up to 30 days. Reading never extends a record. An archived record is restored, not deleted, so archiving cannot lose points.
- **Events.** A give publishes OpenZeppelin's `mint` event (topics `mint` and the member; data the amount, as a map). A send publishes `transfer` (topics `transfer`, the sender and the receiver; data the amount), or `MuxedTransfer` with the muxed id when the receiver is a muxed address with an id.
- **Addresses.** `transfer` takes the receiver as a `MuxedAddress`, the token standard's shape. A plain `G...` or `C...` address reaches it (t16, and the built program above). Both Tellop builders that may build it (0.7.12 and master) know the `muxed-address` kind. A muxed receiver with an id gets the points on its base address. The app's page sends only plain addresses.
- **Tellop's rules for a contract.** `Cargo.toml` keeps the allowed tables, keys and crates at exact versions, `name` is the folder's name and `edition` is `"2021"`; `rust-toolchain.toml` and `.gitignore` are the fundraiser's bytes; all 218 crates in `Cargo.lock` are pinned crates, with the same checksums, of both the 0.7.12 and the master builder. The constructor has 1 input of the 16 allowed, an `Address` named `owner`. No `.rs` file names a file, the build's environment, a macro of its own, another contract's program, a contract address or a way to replace the contract's program; there is no `build.rs`, `src/main.rs` or `src/bin/`.
- **The values file.** `stellar/contracts/reward-points.values.json` is `{"owner": ""}`: a flat object with one key for the one constructor input, named exactly as in the constructor, as both kits' "The values given when it is published" ask.

## Known limits

- **Not audited.** All three reviews were done by reviewers who did not write the contract. No outside party has checked it.
- **Testnet only.** Stellar resets Testnet a few times a year, with notice. A reset deletes the contract, every member's points and the history. The fundraiser's notes record an announced reset on 2026-12-16; no review checked it again. Check Stellar's notice before a club relies on the points.
- **No take-back.** A wrong give stays. See "Can the owner take points back?".
- **The owner gives without limit.** The owner can give any number of points to anyone, the owner included, up to the largest number the contract holds.
- **Points sent to an address nobody uses are stuck.** The contract refuses only itself as a receiver. Points given or sent to another contract that cannot send them, or to a wrong wallet, cannot move again, and nobody can take them back. The page should accept only a wallet address (`G...`) for a member and show it back before the wallet signs.
- **One publish value, given on Tellop's Stellar page.** The constructor takes only `owner`. The app ships `stellar/contracts/reward-points.values.json` with `"owner": ""`, which means "not given yet": the person types their own wallet's `G...` address there on Tellop's Stellar page, and Tellop publishes nothing until they do. The names moved into the code because Tellop's Stellar page draws the contract, that drawing failed when the page's AI split several publish values into separate parts, and without it the page showed no value fields. That reason is the writer's measurement; no review saw the page.
- **The names are fixed.** Every contract published from this source is called "Club points", short name "POINTS", whatever the club. Two clubs' points look alike in a wallet or on an explorer and differ only by the contract's address. To name them otherwise, change the two names in `lib.rs` and in t01, and publish a new contract.
- **The owner must be the person's own wallet.** Tellop's Stellar page does not refuse `"app-account"` as the owner, because its value check lets the app's account stand for any address (read again on master in round 3). The app's account signs only publishes, so with it (or a contract) as the owner nobody can ever give points. No points are lost, because none exist yet: publish again with the right wallet.
- **Quiet periods: lifetimes and archiving.** After about 30 days with no give and no send, the contract's own record can be archived; then every member's reading and sending stops until it is restored. A member's own record can be archived too, after a while without a change that touches it (the network's lifetime for a new record, about 120 days on Mainnet and not checked for Testnet, or 30 days after the last top-up); that stops only that member. No points are lost: an archived record is restored, not deleted. Whether Testnet restores inside the next call, or the app answers `contract-archived` until someone restores it, was not checked live.
- **A send to oneself is allowed.** It changes nothing and still shows a `transfer` event. The page should refuse it.
- **Stellar Expert not verified.** The tests prove each give and each send publishes a token event. That Stellar Expert shows them is not verified until the first publish: the first give and the first send must be looked at there. A give's `mint` event carries its amount as a map, which an explorer may show differently from a plain amount.
- **The WASM size and its untrimmed description.** The local build is 56,221 bytes, of which the interface description is 51,256. OpenZeppelin turns on the SDK's `experimental_spec_shaking_v2` feature, and a plain `cargo build` keeps every type and event the libraries define: 78 kinds of event, among them `Burn`, `Approve`, `OwnershipTransfer` and `OwnershipRenounced`. An explorer may list them. This contract publishes only `mint` and `transfer`, and has no call that could publish the others, whatever that list says. The size is under the network's per-contract limit as last known (64 KiB, as the round-1 reviewer recorded; not checked live) and under the 256 KiB that Tellop's own build accepts for a contract's program. If the contract grows, check the size first.

## Independent review

**Round 1, 2026-12-01.** A reviewer who had not written the contract checked it against its specification: who can call what, the signature on every path that changes points, the refusal order and numbers, arithmetic and the largest total, storage keys, record lifetimes, events, the tests against each promise, Tellop's rules for a contract, and whether the app's page can call `give` and `transfer` through `lib/stellar/contract.ts`. It found nothing blocking, 3 should-fix findings and 10 notes. The writer applied all three should-fixes the same day:

- `approve`, `transfer_from` and `allowance` were removed. They let a wallet the member had allowed send the member's points without the member signing that send, and no test proved that only the allowed wallet could use an allowance.
- t15 was rewritten to call every name with every value shape. The old one sent the same two values to every name, so an ownership transfer, a renounce or a three-value take-back passed it.
- The lifetime test (now t17) counts 30 days itself. The old one read the contract's own constant, so a 7-day lifetime passed it.
- From the notes: t01 checks the publish's signatures before any other call; t12 checks the events right after the refused send; t10 tests one below the upper limit, and so did the name-limit test of that time; the last test is named as a proof of the network's roll-back.

**Round 2, 2026-12-01.** A second reviewer, who had not written the contract and had not done round 1, checked each fix against its finding, reran the writer's 22 mutation controls of that time (all red), added 14 of its own, loaded the built program in a test, read its interface description, and checked the lock file against both builders' pins. It found every round-1 finding closed and nothing blocking or to be fixed. It left 7 notes. Four concern this contract and are stated in this file: what t15 cannot catch and the 29-day line ("Promises and the tests that prove them"), the untrimmed description's events ("Known limits"), and the controls behind the stars (the table). Three concern files outside the contract folder and are in the round-2 findings.

Files reviewed in round 2, before the round-3 change (SHA-256):

| File | SHA-256 |
|---|---|
| `src/lib.rs` | `020333250b83da99ac73868794b218b3ce8c3dbbd682b536c92556a13af5e0c7` |
| `src/test.rs` | `f75f192c5e5ca506e93596c9c0148cbb229a6608bd365d236d8cfc605235fb97` |
| `Cargo.toml` | `c4265e4412832696e6b7cb6e76d6271e6227530c9553623f5b2a943b7df43dc4` |
| `Cargo.lock` | `4f5a7d636d5bcb017cf9a3ea3447552f0bc57508dafe4d857c344991b2c46fa6` |
| `rust-toolchain.toml` | `1452d8a8da590e9bd740a4124a9f8aa109ab9cd7a702f0e2b2b63b0b927ff29c` |
| `.gitignore` | `b53ee26e6ff1da219b0563333a76d2c9ec19eec713d6ee54e11a1edacb0e9f3d` |

**Round 3, 2026-12-01.** After round 2 the writer made one change: the owner became the only publish value. The names moved into the code as "Club points" and "POINTS", refusals 901 and 902 were retired, the name-limit tests t02-t04 went, and the app now ships its values file with `"owner": ""`. A third reviewer, who had not written the contract and had not done rounds 1 or 2, checked that change against the round-2 source and found it right and complete. The work:

- It ran the 15 tests, built the program in the contract folder, and built it again from nothing at another path, to the same bytes.
- It read the interface description: one constructor input, `owner`, an `Address`.
- It checked the lock file against both builders' pins and the values file against both kits' rules.
- It reran the writer's 21 controls (all red) and the twelve round-2 controls that still apply, and added 7 of its own.
- It loaded the new built program in a test.

It found nothing blocking and nothing to be fixed, and nothing from rounds 1 and 2 reopened. It left 5 notes. Three concern this contract and are stated in this file: an owner-only rename would pass t15, with a measured option ("Promises and the tests that prove them"); the constructor's one input is held by the tests' compile (the same section); and every published copy has the same names ("Known limits"). Two concern wording: the constructor's comment names only the owner, and copies outside the contract folder still describe three values. Both are in the round-3 findings.

Files reviewed in round 3 (SHA-256):

| File | SHA-256 |
|---|---|
| `src/lib.rs` | `c5ea75c1833f360655ce8c0357a0cd1cf42641c823dbb2ebad40e6f0f4262b4b` |
| `src/test.rs` | `38f403cd1322c28f28998acc45aafc795e454b7ff62cca49f8f5fc66036127ef` |
| `Cargo.toml` | `c4265e4412832696e6b7cb6e76d6271e6227530c9553623f5b2a943b7df43dc4` |
| `Cargo.lock` | `4f5a7d636d5bcb017cf9a3ea3447552f0bc57508dafe4d857c344991b2c46fa6` |
| `rust-toolchain.toml` | `1452d8a8da590e9bd740a4124a9f8aa109ab9cd7a702f0e2b2b63b0b927ff29c` |
| `.gitignore` | `b53ee26e6ff1da219b0563333a76d2c9ec19eec713d6ee54e11a1edacb0e9f3d` |
| `../../stellar/contracts/reward-points.values.json` | `54564332a39a39467c79c45f01137027a5a99dcd63dd2e7808645533dc665ee0` |

## Versions

- Rust 1.98.1, pinned in `rust-toolchain.toml`; target `wasm32v1-none`.
- `soroban-sdk` 26.1.1; the contract targets interface version 26.
- OpenZeppelin Stellar Contracts 0.7.2: `stellar-tokens` (fungible `Base`), `stellar-access` (`ownable`), `stellar-macros` (`only_owner`). This release requires `soroban-sdk` 26, which is why the SDK is not newer.
- Every dependency is pinned to an exact version in `Cargo.toml`, and `Cargo.lock` holds 218 registry crates, each one of the pinned crates of Tellop 0.7.12's builder and of master's, with the same checksum.

## Rebuild and compare the hash

```sh
cd contracts/reward-points   # rust-toolchain.toml selects Rust 1.98.1
cargo test --locked
SOROBAN_SDK_BUILD_SYSTEM_SUPPORTS_SPEC_SHAKING_V2=1 \
  cargo build --target wasm32v1-none --release --locked
shasum -a 256 target/wasm32v1-none/release/reward_points.wasm
```

For the files reviewed in round 3 the round-3 reviewer measured `d7f8d73add964b9004fed739c2b9a204dfd7e5ac05575ab2aceee58548d33a1a` (56,221 bytes), and a clean rebuild at another path produced the same bytes. The round-2 build of the three-value contract was `a32820f4a4ef7a60532c8c2edafb2164b25ac68be1b4e1a868f32d99807dbb2f` (56,504 bytes); it is no longer this source's build. The variable is needed because of the feature above: without it the SDK refuses a plain `cargo build` for this target. The build embeds no file paths.

Tellop builds the contract itself, on the person's Mac, from its own copy of the pinned crates, its own folder and its own build settings. Its result may differ from this hash. Only a hash that Tellop reports for a publish is the published one.

Reviewed, not audited. Stellar's test network (Testnet) only.
