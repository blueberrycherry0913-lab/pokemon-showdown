/**
 * Fan Game move changes.
 * Flinch and Staggered (12/08/26, design sheet 5.5): Fake Out is the only move that inflicts Staggered (the severe,
 * canon-flinch version); every other move with a flinch chance now inflicts the new partial Flinch.
 */
export const Moves: import('../../../sim/dex-moves').ModdedMoveDataTable = {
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
		shortDesc: "Debug: Flinches the target. +5 priority.",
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
		shortDesc: "Debug: Staggers the target. +5 priority.",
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
		shortDesc: "Debug: Burns the target.",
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
		shortDesc: "Debug: Scorches the target.",
	},
	fakeout: {
		inherit: true,
		secondary: {
			chance: 100,
			volatileStatus: 'staggered',
		},
	},
};
