/** Fan Game format data. Only new species need an entry (inherit: true species keep their parent's). */
export const FormatsData: import('../../../sim/dex-species').ModdedSpeciesFormatsDataTable = {
	// TESTER must be legal in the tier checks (a missing entry reads as "Illegal" and is rejected as not in the National Dex)
	tester: {
		tier: "OU",
		doublesTier: "DOU",
		natDexTier: "OU",
	},
};
