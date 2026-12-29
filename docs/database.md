# Database

Runenwerk has no connection of its own. It uses the one of Foundations through the service `db`, so the tables lie in the database set in `data/hmp-mysql.json` or in the `HMP_MYSQL_*` variables.

## Who creates what

- Foundations create and migrate their own tables (`hmp_…`): accounts, characters, groups, money, jobs, inventory, metadata.
- Every module creates its tables at start with `CREATE TABLE IF NOT EXISTS`. There is nothing to import, and this repository contains no SQL files.
- A column or an index that came later is added by the module at start (`rw_bank_counters.yaw`, `rw_housing_tenancy.refund_due`, an index of `rw_rumors_log`). These statements need MariaDB, see [Getting started](getting-started.md#what-you-need).

The database user needs the rights to create and alter tables. A module whose tables cannot be created logs the error and does not finish its setup.

There is no migration tool. Tables may change without notice while Runenwerk is in alpha. When a later version needs a change the modules do not make themselves, it has to be made by hand. Make a backup before every update.

## Tables

| Module | Tables |
| --- | --- |
| rw-alchemy | `rw_alchemy_brew`, `rw_alchemy_day`, `rw_alchemy_place`, `rw_alchemy_sale`, `rw_alchemy_shelf` |
| rw-arrival | `rw_arrival_places` |
| rw-bank | `rw_bank_counters` |
| rw-chronicle | `rw_chronicle_entry`, `rw_chronicle_tally` |
| rw-club | `rw_club_bout`, `rw_club_duel`, `rw_club_entry`, `rw_club_rating`, `rw_club_season`, `rw_club_tournament` |
| rw-combat | `rw_combat_place` |
| rw-curfew | `rw_curfew_catch`, `rw_curfew_spot` |
| rw-homework | `rw_homework_detention`, `rw_homework_removed`, `rw_homework_task`, `rw_homework_work` |
| rw-housetasks | `rw_housetasks_deed`, `rw_housetasks_heard`, `rw_housetasks_house`, `rw_housetasks_member`, `rw_housetasks_week` |
| rw-housing | `rw_housing_inside`, `rw_housing_item`, `rw_housing_key`, `rw_housing_lodging`, `rw_housing_log`, `rw_housing_rent`, `rw_housing_room`, `rw_housing_tenancy` |
| rw-library | `rw_library_chapter`, `rw_library_mark`, `rw_library_reading`, `rw_library_shelf` |
| rw-needs | `rw_needs_table` |
| rw-panel | `rw_panel_log` |
| rw-paper | `rw_paper_article`, `rw_paper_issue`, `rw_paper_log`, `rw_paper_member`, `rw_paper_print`, `rw_paper_reader`, `rw_paper_report`, `rw_paper_stand`, `rw_paper_version` |
| rw-pets | `rw_pets_animal`, `rw_pets_shop` |
| rw-post | `rw_post_blocks`, `rw_post_letters`, `rw_post_reports`, `rw_post_suspensions` |
| rw-pranks | `rw_pranks_detention`, `rw_pranks_hit`, `rw_pranks_prank`, `rw_pranks_spot` |
| rw-rumors | `rw_rumors_board`, `rw_rumors_echo`, `rw_rumors_heard`, `rw_rumors_log`, `rw_rumors_message`, `rw_rumors_report`, `rw_rumors_suspension`, `rw_rumors_text` |
| rw-school | `rw_school_closing`, `rw_school_enrolment`, `rw_school_exam`, `rw_school_learned`, `rw_school_lesson`, `rw_school_place`, `rw_school_report`, `rw_school_self_study`, `rw_school_student`, `rw_school_teaching` |
| rw-societies | `rw_societies_log`, `rw_societies_member`, `rw_societies_notice`, `rw_societies_society` |
| rw-trade | `rw_trade_counter`, `rw_trade_deal`, `rw_trade_goods`, `rw_trade_line`, `rw_trade_payout`, `rw_trade_sale` |
| rw-travel | `rw_travel_journey`, `rw_travel_known`, `rw_travel_line`, `rw_travel_place` |

The columns are in the `CREATE TABLE` statements of the module, usually in `server/tables.js`. The pages of many modules describe them as well.

`rw-foundations`, `rw-core`, `rw-discord`, `rw-staff`, `rw-hud`, `rw-menu`, `rw-pause`, `rw-handbook`, `rw-jobs`, `rw-duel`, `rw-display` and `rw-housepoints` have no tables.

## Metadata of a character

Small values lie in the metadata of the character (service `meta`), under a key that starts with the module:

| Key | Content |
| --- | --- |
| `rw-arrival:state`, `rw-arrival:choice` | step of the arrival, wished house and alternative |
| `rw-bank:playtime` | played minutes since the last pocket money and number of payments |
| `rw-combat:state` | unconscious or weakened |
| `rw-duel:previous` | the spell set to put back after a duel |
| `rw-needs:state` | hunger and thirst |
| `rw-school:broom`, `rw-school:loanBroom` | brooms from the school |

## Removing a module

Delete its folder from `resources/`. Its tables stay and are used again if the module returns. Drop them by hand if you do not want them any more, after a backup.
