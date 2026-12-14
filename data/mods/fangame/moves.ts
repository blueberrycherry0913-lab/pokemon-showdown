/**
 * Fan Game move changes.
 * Flinch and Staggered (12/08/26, design sheet 5.5): Fake Out is the only move that inflicts Staggered (the severe,
 * canon-flinch version); every other move with a flinch chance now inflicts the new partial Flinch.
 */
export const Moves: import('../../../sim/dex-moves').ModdedMoveDataTable = {
	// Earthquake is a "Grounded" move (12/08/26, user): it can't hit an Airborne target. Flags are copied from stock
	// because `inherit` replaces the flags object rather than merging it.
	earthquake: {
		inherit: true,
		flags: { protect: 1, mirror: 1, nonsky: 1, metronome: 1, grounded: 1 },
	},
	// Cannon moves (12/09/26, user): Heavy Cannon and Pressurized Barrel use this tag. Flags copied from stock, as above.
	hydropump: {
		inherit: true,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1 },
	},
	icebeam: {
		inherit: true,
		flags: { protect: 1, mirror: 1, metronome: 1, cannon: 1 },
	},
	// (TEST) moves (12/08/26): debug moves for trying the status mechanics. TESTER learns every move automatically.
	// Always hit, Normal (Beast) type. The two volatile ones have +5 priority so they land before the target has moved
	// (Flinch / Staggered only matter if the target hasn't acted yet this turn).
	testflinch: {
		num: -1001,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Flinch",
		pp: 40,
		priority: 5,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		volatileStatus: 'flinch',
		target: "normal",
		type: "Normal",
		desc: "Debug move. The target Flinches (its damaging moves this turn get one accuracy roll and can only glance; its Status moves fail). Priority +5. Never misses.",
	},
	teststagger: {
		num: -1002,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Stagger",
		pp: 40,
		priority: 5,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		volatileStatus: 'staggered',
		target: "normal",
		type: "Normal",
		desc: "Debug move. The target is Staggered and loses its action this turn. Priority +5. Never misses.",
	},
	testburn: {
		num: -1003,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Burn",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'brn',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Burns the target (a Burned target is Scorched instead). Never misses.",
	},
	testscorch: {
		num: -1004,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Scorch",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'scr',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Scorches the target. Never misses.",
	},
	teststun: {
		num: -1005,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Stun",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'stun',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Stuns the target (a Stunned target is Paralyzed instead). Never misses.",
	},
	testparalyze: {
		num: -1006,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Paralyze",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'par',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Paralyzes the target. Never misses.",
	},
	testfrostbite: {
		num: -1007,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Frostbite",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'fsb',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Frostbites the target (a Frostbitten target is Frozen instead). Never misses.",
	},
	testfreeze: {
		num: -1008,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Freeze",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'frz',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Freezes the target. Never misses.",
	},
	testspite: {
		num: -1009,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Spite",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'spt',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Spites the target (a Spited target is Cursed instead). Never misses.",
	},
	testcurse: {
		num: -1010,
		accuracy: true,
		basePower: 0,
		category: "Status",
		name: "(TEST) Curse",
		pp: 40,
		priority: 0,
		flags: { protect: 1, reflectable: 1, mirror: 1 },
		status: 'cur',
		target: "normal",
		type: "Normal",
		desc: "Debug move. Curses the target. Never misses.",
	},
	// Bug Bite (design sheet "Copy of Moves", Ready; 12/13/26). The item eating is its Primary Effect (only something
	// aimed at item removal, like Sticky Hold, stops it); the Flinch is its Secondary Effect. Flags copied from stock,
	// plus `bite` (sheet tag "Biting").
	bugbite: {
		inherit: true,
		basePower: 100,
		accuracy: 90,
		pp: 15,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		onHit(target, source, move) {
			const item = target.getItem();
			const isLeftovers = item.id === 'leftovers';
			if (!source.hp || !(item.isBerry || isLeftovers) || !target.takeItem(source)) return;
			this.add('-enditem', target, item.name, '[from] stealeat', '[move] Bug Bite', `[of] ${source}`);
			if (isLeftovers) {
				// one helping of Leftovers: heal 1/16 once; the item is gone for good
				this.heal(source.baseMaxhp / 16, source, source, item);
				return;
			}
			if (this.singleEvent('Eat', item, target.itemState, source, source, move)) {
				this.runEvent('EatItem', source, source, move, item);
				if (item.id === 'leppaberry') target.staleness = 'external';
			}
			if (item.onEat) source.ateBerry = true;
		},
		secondary: {
			chance: 10,
			volatileStatus: 'flinch',
		},
		desc: "Uses Target's Berry or Leftovers Held Item. 10% Flinch.",
	},
	// Love Bite (design sheet "Moves", Ready; 12/14/26). Both effects are Secondary.
	lovebite: {
		num: 10001,
		accuracy: 90,
		basePower: 60,
		category: "Physical",
		name: "Love Bite",
		pp: 15,
		priority: 0,
		flags: { contact: 1, protect: 1, mirror: 1, metronome: 1, bite: 1 },
		secondaries: [
			{ chance: 50, volatileStatus: 'charm' },
			{ chance: 10, volatileStatus: 'flinch' },
		],
		target: "normal",
		type: "Fairy",
		desc: "50% Charm. 10% Flinch.",
	},
	// Two Held Items (12/13/26): descriptions say what these now do
	thief: {
		inherit: true,
		desc: "Steals the target's last-acquired item if the user has room. A Pokemon can hold two items.",
	},
	covet: {
		inherit: true,
		desc: "Steals the target's last-acquired item if the user has room. A Pokemon can hold two items.",
	},
	bestow: {
		inherit: true,
		desc: "Gives the user's last-acquired item to the target if it has room. A Pokemon can hold two items.",
	},
	knockoff: {
		inherit: true,
		desc: "1.5x power if the target holds an item. Removes all of the target's items.",
	},
	trick: {
		inherit: true,
		desc: "User swaps its last-acquired item with the target's last-acquired item.",
	},
	switcheroo: {
		inherit: true,
		desc: "User swaps its last-acquired item with the target's last-acquired item.",
	},
	fling: {
		inherit: true,
		desc: "Flings the user's last-acquired item at the target. Power and effect depend on the item.",
	},
	fakeout: {
		inherit: true,
		secondary: {
			chance: 100,
			volatileStatus: 'staggered',
		},
	},
};
