# Vote contract: review notes

Written on 2026-12-01 by the Tellop team at Pathnomic Labs with Claude. Checked the same day by a reviewer that did not write it, and after each round of fixes by a new reviewer, four in all, none of which wrote it (see "Independent review"). Each reviewer was a fresh Claude agent. No person outside the team, and no outside security firm, reviewed it.

**Reviewed, not audited.** No outside security firm has checked this contract.
**Stellar's test network only.** Do not publish it on the main network or use it for anything of real value.

## What it promises

The owner opens a question with two to six choices and an end time. Each wallet votes once on each question, by signing its own `vote` call, before the end time and only for a choice on that question's list. Anyone can read each question, its counts and any wallet's ballot, during the vote and for at least 60 days after its end (see Known limits). Nobody can change a vote or a count except by a new vote. There is no call to edit, close early, delete or reset a question, no upgrade and no owner hand-over, and the owner cannot vote for anyone else. Each vote is a signed call that anyone can see on Stellar Expert, with the wallet and the choice.

## Who can do what

| Call | Who | When | What it does |
|---|---|---|---|
| `__constructor(owner)` | whoever publishes it, once | `owner` is not the contract itself | Fixes the owner for good. Asks nobody to sign. |
| `open_question(question, ends_at, choice_1 … choice_6)` | the owner only, signing this call | the question is 1 to 200 bytes of plain text; 2 to 6 choices, each 1 to 80 bytes of plain text, none repeated, filled ones first and empty ones at the end; `ends_at` after now and at most 90 days away | Opens question number n (1, 2, 3 …) and answers n. |
| `vote(voter, question_id, choice)` | `voter` only, signing this call | before the question's end; `choice` is 1 to the number of choices; the first vote of this wallet on this question; `voter` is not the contract itself | Adds one to that choice's count and keeps the wallet's ballot. |
| `owner`, `question_count`, `question(question_id)`, `ballot(question_id, voter)` | anyone | any time | Read only. `question` gives the words, the choices, the open and end times, one count for each choice, and `open` (true before the end). `ballot` gives the choice number, or nothing. |

The owner is the `owner` value given at publish (OpenZeppelin `Ownable` and `#[only_owner]`). No call can change or remove it. The owner may vote like any other wallet.

"Plain text" means UTF-8 with no control character (C0, DEL and C1, so every line feed, tab and next-line mark), no line or paragraph separator, none of the listed invisible characters (the zero-width space, direction marks, embeddings, overrides and isolates, the soft hyphen, word joiners and invisible operators, the byte-order mark, the Hangul fillers, the braille blank and a few more), no space of any kind at the start or the end, and no zero-width joiner or non-joiner at the start or the end. The two joiners may stand inside a text: emoji such as a coder or a rainbow flag, and words in Persian or Sinhala, need them. Letters that only look alike, from different alphabets, still pass, and so do a few rare format characters that are not on the list; the page refuses those, except the tag characters that a subdivision flag needs, which both accept. A text that starts with a character that shows nothing by itself (an emoji's variation selector, a combining mark, a tag character) passes the contract; the page refuses it.

`open_question` answers in this order: the owner must sign; then `QuestionEmpty` (901), `QuestionTooLong` (902), `TextNotPlain` (916); then, for each choice in order, an empty one is skipped, then `ChoiceAfterEmpty` (904), `ChoiceTooLong` (905), `TextNotPlain` (916), `ChoiceRepeated` (906); then `TooFewChoices` (903), `EndNotAfterNow` (907), `EndTooFar` (908), and last `TooManyQuestions` (914).

`vote` answers in this order: the contract's own address as `voter` is refused with `VoterIsContract` (913), before any signature check; then `voter` must sign; then `NoSuchQuestion` (909), `VotingEnded` (910), `NoSuchChoice` (911), `AlreadyVoted` (912), and `CountOverflow` (915), which real calls cannot reach.

The constructor refuses the contract itself as the owner with `OwnerIsContract` (900).

## Decisions

The guide left three points open. These are the author's calls, made on 2026-12-01; none changes what the app was asked to do.

- **Choices: two to six per question.** The request's own example has three, and "a few choices" fits six on one phone screen. The page's library passes only single values to a contract call (an address, a whole number, true or false, a text), never a list, so each choice is its own text value, `choice_1` to `choice_6`, with the unused ones empty at the end.
- **Longest vote: 90 days** from the moment the question opens, the same limit the kit puts on a fundraiser's end date.
- **Several questions per contract.** Questions are numbered from 1, each with its own choices, end time, counts and votes, and several may be open at once. Each wallet votes once on each question. Publishing a new contract for every question would cost a new publish and a new address each time; a club asks many questions.

Calls that follow from Tellop's publish values and from the review:

- **The only publish value is the owner.** At most 16 single values can be given when a contract is published, and an empty value means "not given yet", so Tellop publishes nothing while one is left empty. A list of choices of varying length cannot be given that way. The owner opens each question in the app afterwards, with one signed call from their own wallet, which also shows on Stellar Expert.
- **One wallet, one vote; no member list** (review finding 3). The request's words are "each account votes once". The page says plainly that anyone with a wallet on the test network can vote and that the vote counts wallets, not people. A list of member wallets would change what the vote does, so it waits until a club needs it.
- **A result stays readable for 60 days after its end** (review finding 4), raised from 30. With the longest vote that is 150 days, inside the main network's cap of about 180 days (the kit's guide; the test network's own value was not read). A call that anyone may send to keep a result alive longer was not added: it adds a call, and Stellar resets the test network a few times a year anyway.
- **Plain text is checked in the contract too** (review finding 6), not only on the page, so that a caller outside the app cannot store bytes that are not UTF-8, a control character or a line break, one of the listed invisible characters, a joiner at either end, or a space of any kind at either end. Letters that only look alike still pass; only the owner opens questions.
- **Counts are visible while the vote runs.** Every vote is a public signed call, so the counts could be worked out from Stellar Expert anyway; hiding them in the app would only pretend.
- **Not OpenZeppelin's governance crate.** `stellar-governance` 0.7.2 counts token-weighted votes from a second token contract, offers only Against, For and Abstain, takes lists in `propose` and counts its periods in ledgers. A club's vote of two to six named choices, one wallet one vote, needs none of that, and the app has one contract.

## Promises and the tests that prove them

The tests are in `src/test.rs`. Run them with `cargo test --locked`. A star marks a test that was seen to fail when the matching line of the contract was broken on purpose. Each break is made in a fresh copy of the contract, and the unchanged contract passes every test (57 deliberate breaks, all caught; one more, removing the contract's own cap on a lifetime, passes every test because the host applies the same cap: the team's record `tools/mutate.py` and `mutation-results.json` in the vote work folder. The second reviewer re-ran the 37 of its time on the bytes of that time and ran ten more of its own; the third re-ran the 43 of its time on the bytes of that time, with the same failing tests for each, and saw the equivalent break pass every test; the fourth re-ran the 51 of its time with the same results and ran 14 more of its own.)

| Promise | Test |
|---|---|
| The owner is set at publish, and no question exists yet. An unknown number answers `NoSuchQuestion`. | t01 |
| The contract cannot be its own owner (refusal 900, exactly). | t02* |
| The owner opens a question, and anyone reads it with zero counts and `open` true. | t03 |
| Opening emits one event with the number and the end. | t04* |
| Only the owner opens a question: a stranger's signature or no signature is refused, and nothing opens. | t05* |
| The question has words and at most 200 bytes, counted in bytes, not letters. | t06* |
| Two to six choices. | t07* |
| The choices come first, with no empty one between them. | t08* |
| A choice has at most 80 bytes (bytes, not letters) and is never repeated. Different capital letters make different choices. | t09* |
| The end is after now and at most 90 days away. | t10* |
| A vote counts once, on the right choice, and the ballot shows the choice. | t11* |
| A wallet cannot vote a second time, for the same choice or another. | t12* |
| Nobody votes at the end or after it, and `open` turns false at the end. | t13* |
| Nobody votes for a choice that is not on the list: 0, one past the last and the largest number are refused. | t14* |
| Nobody votes on a question that does not exist. | t15 |
| Each vote is the voter's own signed call, and the signature covers the choice. Someone else's signature, the owner's, none, or the voter's for another choice is refused. | t16* |
| The contract cannot vote as itself, even with every signature granted. | t17* |
| A vote emits one event with the question, the wallet and the choice. A refused vote emits nothing. | t18* |
| Questions are separate. A vote reaches only the named one, and a wallet votes once on each. After the end anyone reads both results with no signature. | t19* |
| Every write keeps the records alive through the end plus 60 days. A vote tops each one back up after it has dropped. The longest vote fits the main network's cap. | t20* |
| Question numbers never wrap. | t21* |
| A question and its choices are plain text: no space of any kind at either end, no control character or line break (the whole C0 range, DEL, C1 to U+009F, U+2028, U+2029), none of the listed invisible characters (each range to its top), no joiner at either end, no bytes that are not UTF-8. Turkish, Greek, Cyrillic, Chinese, Devanagari and Persian letters, spaces inside a text, emoji joined with a zero-width joiner and a subdivision flag are fine. | t22* |
| Each refusal keeps its number, 900 to 916. | t23* |
| On a network whose cap on a record's life is lower than a vote needs, every record is kept for the cap, and opening and voting still work. (Its star comes from breaks of the keep-alive lines; the cap line itself is the equivalent break above.) | t24* |

## Checked by hand

- **Signatures.** `vote` requires `voter` to sign the whole call, so the signature covers the question and the choice. `open_question` requires the owner's signature through OpenZeppelin's `#[only_owner]`. The constructor asks nobody to sign. Through the kit's `prepareCall`, each call needs only the sending wallet's own signature, so a page that names another wallet as `voter` is refused before anyone signs.
- **No second vote, even after a record expires.** The ballot is kept for each question and each wallet, and is checked before anything is written. A stored record that expires is archived, not deleted. So an old ballot never reads as "has not voted": the kit's library stops such a call as `contract-archived`, and a call from another tool must restore the ballot first, after which it reads as voted (not checked against the network). Voting also closes at the end, and at five seconds a ledger the ballot lives until the end plus 60 days.
- **No other exit.** The built contract exports exactly `__constructor`, `open_question`, `vote` and four read-only calls (`owner`, `question_count`, `question`, `ballot`). OpenZeppelin's ownership transfer and renounce calls are not exposed, and nothing names an upgrade.
- **Arithmetic.** The counts and question numbers use `checked_add`. The release build keeps overflow checks on. The time-to-ledger sums saturate instead of overflowing. `ends_at - now` runs only after `ends_at > now`.
- **Order of effects.** Every check comes before the first write, and a refused call changes nothing and emits nothing.
- **Record lifetimes.** Opening a question and each vote extend the records they touch, and the contract instance, until the end plus 60 days, and never less than 60 days from now, capped at the network's maximum. Ledgers are counted at five seconds each, OpenZeppelin's convention. The longest vote, 90 days plus 60, is 2,592,000 ledgers, under the main network's ceiling of about 3,110,400 that the kit's guide gives. The test network's live value was not read.
- **Storage keys.** `QuestionsOpened`, `Question`, `Tally` and `Ballot`. None is one of OpenZeppelin's names in the kit's list, and OpenZeppelin `Ownable` keeps its own `Owner` and `PendingOwner`. A comment on `DataKey` says none ever may share a name.
- **Events.** `question_opened`, with the topics `[name, question_id]` and the end time as data. `voted`, with the topics `[name, question_id, voter]` and the choice as data.
- **Error numbers.** The contract's own errors are 900 to 916, clear of the test money's 1 to 15 and OpenZeppelin's 100 to 410 and 1000 and up (Ownable's 2100 to 2102 among them). An `open_question` that the owner did not sign is refused by the network's signature check, which carries no number of this contract's.
- **Plain text.** `is_plain` copies the text into a 200-byte buffer; both callers check the length first (200 bytes for the question, 80 for a choice), and a longer text reads as not plain rather than overrunning the buffer. That last line has no test, because no real call reaches it.
- **Tellop's build rules.** The six build files pass the source reader and the save screen of Tellop 0.7.12 (commit `1c0f8bac8`) and of master (commit `8797a77ff`). The third reviewer ran both builds' real `readContractSnapshot` and save screens on the six files as they were after the second pass, with planted bypasses that each build refused as its rules say; the second did the same one round earlier, and the first ran 0.7.12's reader on the files before the first fixes. The last change after the third pass (the joiners and the blank-looking characters) is in `is_plain` and its list only. Nobody ran the readers again on these bytes; the change adds no file, crate or dependency, and `lib.rs` is still pure ASCII. Covered: the files kept, the toolchain file, `Cargo.toml`, the crates and their exact versions, the include, environment, macro, assembly and upgrade rules, no contract address in the source, and the save screen. Every crate in `Cargo.lock` is in both builds' allowed sets at the same version and checksum; no `stellar-accounts`.

## Known limits

- **Not audited.** All four reviews were done inside the Tellop team, by reviewers that did not write the contract. These notes say "reviewed, not audited" for the people who read the code; no page of the app says the contract is checked, reviewed or safe, as master's kit asks.
- **Test network only.** Stellar resets the test network a few times a year, with notice; the next announced reset is about 2026-12-16 (not confirmed when this was written). A reset deletes the contract, every question, every count and every vote, even part way through a vote.
- **It counts wallets, not people.** Anyone with a test-network wallet can vote, not only club members, and one person can make many wallets for free. The vote page says so.
- **A result can stop being readable 60 days after its end.** After the end no call touches the question, so its records are archived no earlier than about the end plus 60 days (later for a short vote: a new record starts with the network's minimum life, about 120 days on the main network by the kit's guide), and so is the contract itself, no earlier than the last question's end plus 60 days. The kit's library may then answer `contract-archived` (it does when the network asks for a restore; whether the test network asks for one was not checked), and it has no call that restores a record. Each vote's transaction still shows on Stellar Expert until the next reset.
- **Votes and running counts are public during the vote.** Late voters see who is winning, and anyone who knows whose wallet it is sees that person's choice. The vote page says so.
- **Nothing can fix a mistake.** No question can be edited, closed early or deleted. A question with a typo stays open for votes until its end, and the owner can only open a corrected one beside it. The owner is fixed for good: if the owner's wallet is lost, nobody can open a new question, and the questions already open keep working.
- **The end time is exact and exclusive.** A vote at the end time or after it is refused. The page turns the chosen day into one exact time and shows it. A vote signed seconds before the end can land after it; the network then refuses it, and the voter still pays the small fee.
- **Lengths are bytes, not letters.** A Turkish letter such as `ş` is two bytes, and many emoji are four, so 200 bytes can be as few as 100 Turkish letters.
- **Letters that only look alike are accepted.** A Latin `a` and a Cyrillic `а` make two different choices that look the same. A joiner inside a word does the same: `Yes` and `Yes` with a zero-width joiner between two letters are two choices that look alike. The contract cannot tell them apart. Only the owner opens questions, so this is a mistake path, not an attack.
- **A text that shows nothing can pass the contract.** A choice made only of characters that show nothing by themselves (an emoji's variation selector, a tag character, a combining grapheme joiner) opens if it is sent from outside the app. The page refuses a text that starts with such a character, so the app never sends one.
- **No tie rule.** The contract only counts. The page shows only the counts and names no winner, so a tie shows as equal counts.
- **The owner must be the person's own wallet.** Tellop's Stellar page accepts the app's own account as an address, but a vote with that owner can never open a question, and the contract cannot tell. It would have to be published again.
- **If ledgers close faster than five seconds,** lifetimes are shorter in days than planned. At 2.5 seconds a ledger, a 90-day vote that nobody touches for 75 days is archived before its end, and the page may then be unable to take votes until the records are restored (not checked against the network).
- **`CountOverflow` (915) has no test.** No real use can reach four billion votes on one question.
- **The local build's interface description is untrimmed.** A plain `cargo build` keeps OpenZeppelin types and events the contract does not use, so an explorer may list them. The contract has no transfer or upgrade call, whatever that list says.

## Independent review

On 2026-12-01 a reviewer that did not write the contract checked it against its specification and the rules of Tellop 0.7.12: signatures, double voting (with an expired ballot too), the end-time boundary, choice bounds, text limits, question numbers, storage keys, record lifetimes, what a failed call leaves behind, events, error numbers, the tests and the design. The reviewer ran Tellop's own source reader and save screen from commit `1c0f8bac8` on the six files, with four planted bypasses as controls. It found no blocking issue, four follow-ups and fourteen notes. Applied the same day:

- The tests write the 200-byte and 80-byte limits as numbers, with a two-byte-letter case for a choice too (t06, t09); either limit changed now fails a test.
- A test pins every refusal number (t23), and t02 now expects exactly refusal 900.
- The contract refuses text that is not plain (refusal 916, t22): a space at either end, a control character, or bytes that are not UTF-8.
- A result stays alive for 60 days after its end, not 30 (t20 checks the figure and the network's cap written out).
- These notes: wallets, not people; public votes; the reset; what happens to a result after 60 days; the exact end time; the owner value.

On 2026-12-01 a second reviewer that did not write the contract checked the fixes. It ran the real source readers and save screens of Tellop 0.7.12 (commit `1c0f8bac8`) and master (commit `8797a77ff`) on the six files, with planted bypasses as controls; both answered `ok` with `vote` as the app's only own contract. It re-ran the 37 deliberate breaks of that time on the bytes of that time with the same results, and ran ten more of its own. It found no blocking issue, four follow-ups and nine notes. Applied the same day:

- The plain-text check does what these notes say: it now refuses every control character (C0, DEL and C1), line and paragraph separators, the common invisible formatting characters, and a space of any kind at either end, and t22 tests 0x1f, CR, ESC, U+0085, U+2028, a no-break space at an end, a zero-width space and a direction override. A break that used to pass every test (refusing only controls below 0x0b) now fails t22.
- t24: on a network whose cap is lower than a vote needs, every record is kept for the cap. Removing the contract's own cap line still passes t24, because the host clamps a lifetime to the network's cap by itself: the line stays as a second guard, with no test of its own.
- `is_plain` reads a text longer than its buffer as not plain, so a later change of a limit can never overrun it.
- The breaks behind t19's star are now in the team's record (every vote counted on question 1; a ballot that ignores the question).
- These notes: when a result can be read, how long a short vote's records live, what faster ledgers do, look-alike letters, the tie, and which build's figures are which.

On 2026-12-01 a third reviewer that did not write the contract checked the fixes after the second pass. It ran both builds' real source readers and save screens on those bytes with planted bypasses, re-ran the 43 breaks of that time with the same results, ran eight more of its own, fuzzed the plain-text check with 6,000 calls (never a host error), and confirmed the equivalent break against the host's source (`soroban-env-host` 26.1.4 clamps a lifetime to the network's cap). It found no blocking issue, four follow-ups and seven notes. Applied the same day:

- The two joiners (U+200C, U+200D) are allowed inside a text and refused at either end, in the contract and on the page alike, so emoji such as a coder or a rainbow flag and Persian and Sinhala words can be choices (t22).
- The list of invisible characters now also holds the Hangul fillers, the braille blank and the interlinear annotation marks, and `TextNotPlain`'s comment says "one of the listed invisible characters".
- t22 tests the top of each range (U+009F, U+2064, U+206F), more kinds of space at an end, the blank-looking characters, and a joiner alone or at an end; t09 tests that a choice too long and not plain answers too long first. Every break pass 3 found passing (four weaker checks, joiners everywhere, the choice's order) now fails a test.
- These notes: the words pass 3 gave for what is unproven against the network, and which reviewer ran what on which bytes.

On 2026-12-01 a fourth reviewer that did not write the contract checked the fixes after the third pass. It confirmed that the page and the contract agree on the joiners and that the page is never looser on the listed characters (a sweep of all 1,112,064 code points), re-ran the 51 breaks of that time with the same results, and ran 14 more of its own. It found no blocking issue, three follow-ups and five notes. Applied the same day, none of them changing the built contract (the local build's hash stayed the same):

- t22 refuses every member of the small groups (the left-to-right mark, the fourth Hangul filler, all three interlinear marks, the embeddings and the pop) and each joiner at each end; the six breaks it found passing now fail t22.
- The page refuses a text that starts with a character that shows nothing by itself, and its test covers each joiner at each end and every Hangul filler; each of these page rules was seen to fail its test when weakened.
- The source's opening comment no longer says "reviewed", because Tellop draws the contract's diagram from the source for the person to see.
- These notes: the tag characters, the blank start, the joiner look-alike, and that the readers were not run again on the last bytes.

Reviewed, not audited. Stellar's test network only.

## Versions

- Rust 1.98.1, pinned in `rust-toolchain.toml` (the fundraiser's file, byte for byte); target `wasm32v1-none`.
- `soroban-sdk` 26.1.1; the contract targets interface version 26.
- OpenZeppelin Stellar Contracts 0.7.2: `stellar-access` (Ownable) and `stellar-macros` (`only_owner`).
- Every dependency is pinned to an exact version in `Cargo.toml`. `Cargo.lock` is included, and each crate in it is in Tellop's allowed set at the same version and checksum.

## Rebuild and compare the hash

```sh
cd contracts/vote   # rust-toolchain.toml selects Rust 1.98.1
cargo test --locked
SOROBAN_SDK_BUILD_SYSTEM_SUPPORTS_SPEC_SHAKING_V2=1 \
  cargo build --target wasm32v1-none --release --locked
shasum -a 256 target/wasm32v1-none/release/vote.wasm
```

The local build of this version is `5c1cc219e1ac6c486ff6714a378bb56a901169df8416d7780881d7c01df16fec` (19,122 bytes). The variable is needed because OpenZeppelin turns on the SDK's `experimental_spec_shaking_v2` feature: without it the SDK refuses a plain `cargo build` for this target. Tellop builds the contract again on the person's Mac, without `--locked`; the build it publishes is the one to compare with Stellar Expert.
