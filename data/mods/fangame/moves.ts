/**
 * Fan Game move changes.
 * Flinch and Staggered (12/08/26, design sheet 5.5): Fake Out is the only move that inflicts Staggered (the severe,
 * canon-flinch version); every other move with a flinch chance now inflicts the new partial Flinch.
 */
export const Moves: import('../../../sim/dex-moves').ModdedMoveDataTable = {
	fakeout: {
		inherit: true,
		secondary: {
			chance: 100,
			volatileStatus: 'staggered',
		},
	},
};
