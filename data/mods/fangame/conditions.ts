/**
 * Fan Game conditions (12/05/26)
 *
 * Status Escalation (12/06/26): many non-volatile statuses get a minor and a severe tier. Poison family:
 * - Poison (psn): 5% max HP per turn, Def and Sp. Def x0.9.
 * - Toxic (tox): 15% max HP per turn (flat, no longer escalating each turn), Def and Sp. Def x0.75.
 * - Getting poisoned again while Poisoned escalates to Toxic (see trySetStatus in scripts.ts).
 */
// Chat hints (12/06/26): shown to both players the first time each status appears in a battle
const POISON_HINT = "Poison: the Pokémon loses 5% of its max HP every turn, and its Defense and Sp. Def are " +
	"lowered by 10%. If it gets poisoned again, the poison escalates to Toxic.";
const TOXIC_HINT = "Toxic: the Pokémon loses 15% of its max HP every turn (the damage no longer builds up), and " +
	"its Defense and Sp. Def are lowered by 25%.";

export const Conditions: import('../../../sim/dex-conditions').ModdedConditionDataTable = {
	psn: {
		inherit: true,
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'psn', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'psn');
			}
			this.hint(POISON_HINT, true);
		},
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
		onStart(target, source, sourceEffect) {
			if (sourceEffect?.id === 'toxicorb') {
				this.add('-status', target, 'tox', '[from] item: Toxic Orb');
			} else if (sourceEffect?.effectType === 'Ability') {
				this.add('-status', target, 'tox', '[from] ability: ' + sourceEffect.name, `[of] ${source}`);
			} else {
				this.add('-status', target, 'tox');
			}
			this.hint(TOXIC_HINT, true);
		},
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
