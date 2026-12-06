/**
 * Fan Game conditions (12/05/26)
 *
 * Status Escalation (12/06/26): many non-volatile statuses get a minor and a severe tier. Poison family:
 * - Poison (psn): 5% max HP per turn, Def and Sp. Def x0.9.
 * - Toxic (tox): 15% max HP per turn (flat, no longer escalating each turn), Def and Sp. Def x0.75.
 * - Getting poisoned again while Poisoned escalates to Toxic (see trySetStatus in scripts.ts).
 */
export const Conditions: import('../../../sim/dex-conditions').ModdedConditionDataTable = {
	psn: {
		inherit: true,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp / 20);
		},
		onModifyDef(def) {
			return this.chainModify(0.9);
		},
		onModifySpD(spd) {
			return this.chainModify(0.9);
		},
	},
	tox: {
		inherit: true,
		onResidual(pokemon) {
			this.damage(pokemon.baseMaxhp * 3 / 20);
		},
		onModifyDef(def) {
			return this.chainModify(0.75);
		},
		onModifySpD(spd) {
			return this.chainModify(0.75);
		},
	},
	// Replaces infatuation. No effect yet: it only exists so abilities (Aroma Veil) can block it.
	charm: {
		name: 'Charm',
		noCopy: true,
	},
};
