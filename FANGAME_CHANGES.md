# Fan Game Changes

Everything changed from official Pokémon Showdown, for both the server and the client. Newest entries go at the bottom of each category.
One short line per change, dated (MM/DD/YY). Technical details are in the git commit messages.

Previous work (before 12/05/26) is archived in the `pokemon-showdown-archive` / `pokemon-showdown-client-archive` repos.

## Project
(12/05/26) Fresh start: server and client reset to official Pokémon Showdown; old work archived
(12/05/26) Client teambuilder and dex data now come from our server on GitHub (changes show after pushing)
(12/05/26) Custom .bat files created to auto launch and run local server with auto-login features
(12/05/26) Launcher warns when local changes haven't been pushed to GitHub

## Admin
(12/05/26) TesterPorygon and TesterRotom added as Admins

## Fixes
(12/05/26) Fixed the new client failing to connect to a local server
(12/05/26) Fixed auto-login always saying "wrong password" (login now goes through a local relay)
(12/05/26) Fixed the teambuilder treating Testing Standard as plain Gen 9; it now uses Champions National Dex's Pokémon, moves and stat points
(12/05/26) Fixed the launcher's client build failing after the Ability box was removed (translation list updated)

## UI/Visual Changes
(12/05/26) Dark Theme Set as Default
(12/05/26) Custom Background Applied (harbor scene)
(12/05/26) 2D Sprites Set as Default (instead of 3D models)
(12/05/26) New "Ability-Dex" panel: selecting a Pokémon in the teambuilder opens it on the right and lists all of that Pokémon's abilities (display only; battles unchanged)
(12/05/26) Ability box removed from the teambuilder (abilities are shown in the Ability-Dex instead)
(12/05/26) Ability-Dex no longer marks Hidden Abilities (that mechanic is being retired)
(12/05/26) Battle tooltips list all of a Pokémon's abilities instead of one
(12/05/26) "Ability-Dex" is now the "Pokédex": animated sprite (top left), base stats and total (top right) with a Stats/Compare toggle that colors each stat's change from the official value, then the ability boxes underneath
(12/05/26) Pokédex: bigger type icons next to the name (the rounded icons the teambuilder uses), narrower stats box, and a new "Defenses" box showing how much damage each type does to that Pokémon (4×, 2×, 1×, ½×, ¼×, 0×)
(12/05/26) Custom type icon for the new Cosmic type (purple #3A1F7A, rounded star with a small companion star) and its classic flat "COSMIC" label (tooltips, move lists)
(12/05/26) Pokédex Defenses box has a Fan game / Canon toggle: Canon shows the official type matchups for that Pokémon, without the Cosmic type
(12/05/26) Pokédex Defenses box hides Rock and Ground (the Fan game view); the Canon view still shows them with their official matchups
(12/06/26) Type lists (Pokédex Defenses, teambuilder) are now in alphabetical order by the displayed name, with Earth and Cosmic in their proper spots
(12/06/26) Pokédex Defenses (Fan game view) has an Abilities Off/On toggle: On applies abilities tagged "Type Reduction" to the matchups; only Thick Fat is tagged so far (Venusaur: Fire and Ice 2× becomes 1×, Electric ½× becomes ¼×)

## Formats
(12/05/26) New format "Testing Standard" (copy of Champions National Dex) is now the only selectable format and the default; other formats are hidden, not deleted
(12/05/26) No abilities are banned in Testing Standard anymore (Arena Trap, Moody, Power Construct, Shadow Tag, Sand Veil and Snow Cloak are now allowed)

## Mechanics
(12/05/26) All abilities active: in battle, every Pokémon has all of its abilities at once
(12/05/26) New "Move Disable" tag: Disable, Encore, Taunt and Torment work as before, but abilities can now block all of them at once
(12/05/26) New Charm status (will replace infatuation); it has no effect yet
(12/05/26) New "Projectile" move tag added; no moves have it yet (the move update will assign it)
(12/05/26) Pokémon now have 0 IVs in every stat instead of 31 (stats are calculated with 0 IVs, in battle and in the teambuilder)
(12/05/26) New type "Cosmic" added: every matchup is neutral for now, and no Pokémon has it yet
(12/05/26) New type "Earth" (Rock and Ground are merging into it): looks like Ground but says Earth, and every matchup is neutral for now
(12/05/26) Rock and Ground type matchups are switched off (neutral) but the types still exist, so Pokémon and moves with them keep working until moved to Earth
(12/06/26) Types renamed (names and icons only; symbols and matchups unchanged): Psychic is now Mind, Flying is Air, Normal is Beast, Fighting is Chi
(12/06/26) New type chart from the design sheet is in: all 18 types (Earth and Cosmic included) use the sheet's matchups, and the sheet has no immunities, so every immunity (Ghost vs Normal, Ground vs Electric, etc.) is gone

## Abilities
(12/05/26) Neutralizing Gas no longer disables its user's other abilities, only other Pokémon's
(12/05/26) Stench is now Rancid Stench: every turn, other Pokemon without it have a 25% chance to flinch (no attack needed)
(12/05/26) Aroma Veil now also protects against Charm, all Move Disable effects and Rancid Stench
(12/05/26) New ability Intercepting Vines: immune to non-super-effective Projectile moves (judged on its original typing)
(12/05/26) Chlorophyll nerfed: Speed x1.1 normally, x1.5 in Harsh Sun (Grass Domain support is set up for later)
(12/05/26) Thick Fat now also halves Electric-type damage
(12/05/26) Venusaur and Mega Venusaur reworked: new base stats (Venusaur 125/75/75/110/100/65, Mega 110/145/100/80/110/80) and abilities Intercepting Vines, Chlorophyll, Aroma Veil, Thick Fat (Pokémon can now have more than 4 abilities)
(12/05/26) Ability-Dex redesigned: bigger text, each ability in its own box (bold name, description underneath) that reflows to fit any number of abilities; count reads like "4 Abilities"
(12/05/26) The five sheet-ready abilities now use the design sheet's descriptions word for word
(12/05/26) Charizard (and both Megas) and Blastoise (and Mega) have new base stats (stats only for now; abilities and types still to do)
(12/05/26) Base stats updated again for Venusaur (and Mega), Charizard and Blastoise to match the latest design sheet
(12/06/26) Charizard is now Fire/Dragon with abilities Burning Soul, Honorbound, No Guard and Airborne; Blastoise has Pressurized Barrel, Shell Armor, Immunity and Heavy Cannon (Mega forms unchanged apart from stats)
(12/06/26) New abilities: Burning Soul (attack boost scaled by HP: +75% at full, 0% at half, -75% at 1%), Honorbound (Status moves and "Conditional"-tagged moves fail for every active Pokémon), Airborne (Levitate-style), Pressurized Barrel and Heavy Cannon (need Cannon-tagged moves, none assigned yet)
(12/06/26) Shell Armor now also halves damage from Slicing moves; Immunity now also makes the Pokémon immune to Poison-type moves (tagged "Type Immunity", so it shows in the Pokédex Abilities toggle)
(12/06/26) New "Conditional" move tag: only Sucker Punch has it for now; Honorbound blocks it
