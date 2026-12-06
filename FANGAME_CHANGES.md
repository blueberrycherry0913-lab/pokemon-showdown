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

## Formats
(12/05/26) New format "Testing Standard" (copy of Champions National Dex) is now the only selectable format and the default; other formats are hidden, not deleted
(12/05/26) No abilities are banned in Testing Standard anymore (Arena Trap, Moody, Power Construct, Shadow Tag, Sand Veil and Snow Cloak are now allowed)

## Mechanics
(12/05/26) All abilities active: in battle, every Pokémon has all of its abilities at once (abilities banned in the format, like Shadow Tag, are left out)

## Abilities
(12/05/26) Neutralizing Gas no longer disables its user's other abilities, only other Pokémon's
