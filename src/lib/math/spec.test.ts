import { test } from 'node:test';
import assert from 'node:assert/strict';

import { computeBatch, computeDrinkSpec, linesForService } from './spec.ts';
import { computeComposition } from './composition.ts';
import type { DrinkVersion, Form, Ingredient, IngredientLine, ResolvedLine } from './types.ts';

const close = (a: number, b: number, tol = 1e-3) =>
  assert.ok(Math.abs(a - b) < tol, `${a} !== ${b} within ${tol}`);

// ---------------------------------------------------------------------------
// A stirred equal-parts build. Every figure below was worked by hand first.
// ---------------------------------------------------------------------------

const ingredient = (
  id: string,
  category: string,
  form: Partial<Form> & { abvPercent: number },
): Ingredient => ({
  id,
  name: id,
  kind: 'ingredient',
  category,
  forms: [
    {
      id: 'standard',
      densityGPerMl: 0.95,
      sugarGPer100: 0,
      acidPercent: 0,
      animalOrigin: 'none',
      allergenTags: [],
      ...form,
    },
  ],
});

const line = (id: string, ingredientRef: string, amount: number): IngredientLine => ({
  id,
  ingredientRef,
  formRef: 'standard',
  amount,
  unit: 'ml',
});

function resolve(pairs: Array<[IngredientLine, Ingredient]>): ResolvedLine[] {
  return pairs.map(([l, ing]) => {
    const form = ing.forms[0];
    if (!form) throw new Error('fixture ingredient has no form');
    return { line: l, ingredient: ing, form };
  });
}

const gin = ingredient('gin', 'gin', { abvPercent: 40 });
const aperitivo = ingredient('campari', 'bitter-aperitivo', {
  abvPercent: 25,
  sugarGPer100: 24,
  per100Basis: 'ml',
});
const vermouth = ingredient('sweet-vermouth', 'vermouth', {
  abvPercent: 16,
  sugarGPer100: 13,
  per100Basis: 'ml',
});

const equalParts: ResolvedLine[] = resolve([
  [line('gin', 'gin', 30), gin],
  [line('campari', 'campari', 30), aperitivo],
  [line('vermouth', 'sweet-vermouth', 30), vermouth],
]);

const version: DrinkVersion = {
  id: 'classic',
  label: 'Classic',
  defaultDrinks: 1,
  method: 'stirred',
  dilutionClass: 'stirred',
  bitterness: 'high',
  batchable: 'full',
  servedOverIce: true,
  lines: equalParts.map((r) => r.line),
  steps: [],
};

test('the composition of an equal-parts stirred build', () => {
  const c = computeComposition(equalParts);

  close(c.pouredVolumeMl, 90);
  // 40% of 30 + 25% of 30 + 16% of 30 = 12 + 7.5 + 4.8
  close(c.alcoholMl, 24.3);
  close(c.pouredAbvPercent, 27);
  // 24 g/100ml over 30 ml, plus 13 g/100ml over 30 ml.
  close(c.sugarG, 11.1);
  close(c.acidG, 0);
});

// A dataset figure per 100 g on a line poured in millilitres crosses through
// the density; a label figure per 100 ml does not. Reading the first as the
// second understated every dense sweet liquid by its own density.
test('per-100 figures are read in the basis the Form states', () => {
  const perGram = ingredient('honey', 'sweetener', {
    abvPercent: 0,
    densityGPerMl: 1.43,
    sugarGPer100: 82,
  });
  const perMl = ingredient('syrup', 'syrup', {
    abvPercent: 0,
    densityGPerMl: 1.23,
    sugarGPer100: 61,
    per100Basis: 'ml',
  });

  // 10 ml of honey weighs 14.3 g, and 82% of that is sugar.
  close(computeComposition(resolve([[line('honey', 'honey', 10), perGram]])).sugarG, 11.726);
  // 10 ml of a syrup stated per 100 ml is simply a tenth of the figure.
  close(computeComposition(resolve([[line('syrup', 'syrup', 10), perMl]])).sugarG, 6.1);
});

test('the spec panel reproduces the reference figures', () => {
  const spec = computeDrinkSpec(version, equalParts);

  close(spec.finalVolumeMl, 125.729);
  close(spec.alcohol.finalAbvPercent, 19.327, 1e-2);
  close(spec.alcohol.pureAlcoholG, 19.173, 1e-2);
  close(spec.sugarGPerL, 88.3, 0.1);

  const us = spec.alcohol.standardDrinks.find((d) => d.id === 'us');
  const uk = spec.alcohol.standardDrinks.find((d) => d.id === 'uk');
  close(us?.drinks ?? 0, 1.369, 1e-2);
  close(uk?.drinks ?? 0, 2.397, 1e-2);

  // Alcohol energy plus the sugar's own: 19.173 x 7 + 11.1 x 4.
  close(spec.nutrition.kcal, 178.6, 0.5);
});

test('energy is never double-counted through a stated bottle figure', () => {
  // A bottle's stated kcal already contains its alcohol. If the engine added
  // the separately computed alcohol energy to a stated figure, a spirit's
  // energy would roughly double.
  const spec = computeDrinkSpec(version, equalParts);
  close(spec.nutrition.alcoholKcal + spec.nutrition.macroKcal, spec.nutrition.kcal);
  close(spec.nutrition.macroKcal, 44.4, 0.1);
});

test('the final ABV is an estimate but the pure alcohol is not', () => {
  const spec = computeDrinkSpec(version, equalParts);

  // The ABV divides by a modelled volume; the grams of alcohol never touch it.
  assert.equal(spec.alcohol.abvEstimated, true);
  assert.equal(spec.dilution.estimated, true);
});

test('panels are derived from the data, not tagged', () => {
  const spec = computeDrinkSpec(version, equalParts);

  assert.equal(spec.panels.alcohol, true);
  assert.equal(spec.panels.dilution, true);
  assert.equal(spec.panels.brew, false);
  assert.equal(spec.panels.ferment, false);
});

test('the base spirit is ranked by alcohol contribution', () => {
  const spec = computeDrinkSpec(version, equalParts);
  const spirits = spec.facets.baseSpirits.map((s) => s.spirit);

  // Gin contributes 12 ml of the 24.3 and the bitter aperitivo 7.5. The
  // vermouth's 4.8 is deliberately unmapped: it is a modifier, and folding it
  // into the aperitivo bucket would let two modifiers outvote the base spirit
  // and make an equal-parts gin drink report as something else.
  assert.equal(spirits[0], 'gin');
  assert.deepEqual(new Set(spirits), new Set(['gin', 'aperitivo']));
});

test('bitterness passes through as authored and is marked uncomputed', () => {
  const spec = computeDrinkSpec(version, equalParts);
  const bitter = spec.bars.find((b) => b.key === 'bitter');
  const strong = spec.bars.find((b) => b.key === 'strong');

  assert.equal(bitter?.computed, false);
  assert.equal(bitter?.value, null);
  assert.equal(bitter?.display, 'high');
  assert.equal(strong?.computed, true);
});

test('a drink with no acid reads "none" rather than a measurement', () => {
  const spec = computeDrinkSpec(version, equalParts);
  assert.equal(spec.bars.find((b) => b.key === 'sour')?.display, 'none');
});

// ---------------------------------------------------------------------------
// The service modes. This is the invariant the whole feature rests on.
// ---------------------------------------------------------------------------

test('every per-drink figure is identical in both service modes', () => {
  // The batch is computed to arrive at the same drink. If this ever fails, the
  // batch arithmetic is wrong and the page would be showing it as right.
  const spec = computeDrinkSpec(version, equalParts);
  const batch = computeBatch(spec, version, 12);

  // Every line, water included, is already per drink — so the batched list can
  // be fed straight back in with no rescaling at all. That it needs none is
  // itself part of the point.
  const batchedSpec = computeDrinkSpec(
    { ...version, dilutionClass: 'none' },
    linesForService(equalParts, batch, 'batch'),
  );

  close(batchedSpec.finalVolumeMl, spec.finalVolumeMl, 1e-6);
  close(batchedSpec.alcohol.finalAbvPercent, spec.alcohol.finalAbvPercent, 1e-6);
  close(batchedSpec.alcohol.pureAlcoholG, spec.alcohol.pureAlcoholG, 1e-6);
  close(batchedSpec.sugarGPerL, spec.sugarGPerL, 1e-6);
  close(batchedSpec.nutrition.kcal, spec.nutrition.kcal, 1e-6);
});

test('the batch water line is the dilution figure, stated per drink', () => {
  const spec = computeDrinkSpec(version, equalParts);
  const batch = computeBatch(spec, version, 12);

  assert.equal(batch.available, true);
  // Per drink, like every other line, so ordinary scaling multiplies it up
  // alongside them rather than every consumer special-casing one row.
  close(batch.waterLine?.amount ?? 0, 35.729, 0.01);
  assert.equal(batch.waterLine?.computed, true);

  // The yield is the one figure about the whole batch, so it is absolute.
  close(batch.yieldMl, 125.729 * 12, 0.01);
});

test('batching is unavailable below two drinks and says why', () => {
  const spec = computeDrinkSpec(version, equalParts);
  const one = computeBatch(spec, version, 1);

  assert.equal(one.available, false);
  assert.match(one.unavailableReason ?? '', /2 drinks/);
});

test('a drink that takes no dilution offers no batch mode', () => {
  const hot: DrinkVersion = { ...version, dilutionClass: 'none', batchable: 'none' };
  const spec = computeDrinkSpec(hot, equalParts);
  const batch = computeBatch(spec, hot, 12);

  assert.equal(batch.available, false);
  assert.equal(batch.waterLine, null);
});

test('made-to-order service inserts no water line', () => {
  const spec = computeDrinkSpec(version, equalParts);
  const batch = computeBatch(spec, version, 12);

  assert.equal(linesForService(equalParts, batch, 'order').length, 3);
  assert.equal(linesForService(equalParts, batch, 'batch').length, 4);
});

// ---------------------------------------------------------------------------
// Partial consumption
// ---------------------------------------------------------------------------

test('a rinse contributes almost nothing and marks the drink an estimate', () => {
  const absinthe = ingredient('absinthe', 'absinthe', { abvPercent: 68 });
  const withRinse = resolve([
    [line('whisky', 'gin', 60), gin],
    [{ ...line('rinse', 'absinthe', 5), consumedFraction: 0.04 }, absinthe],
  ]);

  const spec = computeDrinkSpec({ ...version, bitterness: 'low' }, withRinse);

  // 5 ml of a 68% spirit would add 3.4 ml of alcohol; 4% of it adds 0.136.
  close(spec.composition.alcoholMl, 24 + 0.136, 1e-3);
  assert.equal(spec.composition.estimated, true);
  assert.ok(spec.composition.issues.some((i) => i.kind === 'partial-consumption'));
});

test('the shopping amount is unaffected by partial consumption', () => {
  // The reader still has to buy the whole 5 ml they are about to pour away.
  const absinthe = ingredient('absinthe', 'absinthe', { abvPercent: 68 });
  const rinse: IngredientLine = { ...line('rinse', 'absinthe', 5), consumedFraction: 0.04 };
  const lines = resolve([[rinse, absinthe]]);

  assert.equal(lines[0]?.line.amount, 5);
});

// ---------------------------------------------------------------------------
// A line added after whatever drives the dilution model — French 75's
// sparkling-wine top is the first published case. It was never in the tin, so
// it must not take the fixed shaken fraction, but it still has to reach the
// final volume and contribute its own alcohol. Figures worked by hand first.
// ---------------------------------------------------------------------------

test('a line marked addedAfterDilution is excluded from the dilution basis only', () => {
  const base = ingredient('gin', 'gin', { abvPercent: 40 });
  const topper = ingredient('sparkling-wine', 'wine', { abvPercent: 12 });
  const lines = resolve([
    [line('gin', 'gin', 45), base],
    [{ ...line('sparkling', 'sparkling-wine', 65), addedAfterDilution: true }, topper],
  ]);

  const c = computeComposition(lines);

  // Both lines count toward what actually reaches the glass.
  close(c.pouredVolumeMl, 110);
  close(c.alcoholMl, 18 + 7.8); // 45 x 40% + 65 x 12%

  // Only the un-flagged 45 ml counts toward the dilution basis.
  close(c.dilutionBasisVolumeMl, 45);
  close(c.dilutionBasisAbvPercent, 40);
});

test('an added-after line skips the shake fraction but still reaches final volume', () => {
  const base = ingredient('gin', 'gin', { abvPercent: 40 });
  const topper = ingredient('sparkling-wine', 'wine', { abvPercent: 12 });
  const lines = resolve([
    [line('gin', 'gin', 45), base],
    [{ ...line('sparkling', 'sparkling-wine', 65), addedAfterDilution: true }, topper],
  ]);

  const shakenTopped: DrinkVersion = {
    ...version,
    dilutionClass: 'shaken',
    lines: lines.map((r) => r.line),
  };
  const spec = computeDrinkSpec(shakenTopped, lines);

  // 45 ml shaken at the fixed 50% fraction is 22.5 ml of dilution water — not
  // the 55 ml a naive 50% of the full 110 ml poured would give.
  close(spec.dilution.dilutionMl, 22.5);
  // The topper's own 65 ml still has to be in the glass: 110 + 22.5.
  close(spec.finalVolumeMl, 132.5);
});

test('a line without the flag computes exactly as it always has', () => {
  // Same two ingredients, neither flagged: the whole 110 ml should take the
  // shake fraction, matching the model's behaviour before this flag existed.
  const base = ingredient('gin', 'gin', { abvPercent: 40 });
  const topper = ingredient('sparkling-wine', 'wine', { abvPercent: 12 });
  const lines = resolve([
    [line('gin', 'gin', 45), base],
    [line('sparkling', 'sparkling-wine', 65), topper],
  ]);

  const shaken: DrinkVersion = {
    ...version,
    dilutionClass: 'shaken',
    lines: lines.map((r) => r.line),
  };
  const spec = computeDrinkSpec(shaken, lines);

  close(spec.dilution.dilutionMl, 55); // 50% of the full 110 ml
  close(spec.finalVolumeMl, 165);
});

// ---------------------------------------------------------------------------
// The checks that catch authoring errors at volume
// ---------------------------------------------------------------------------

test('an alcoholic form authored in grams with no density refuses to guess', () => {
  const solid: Ingredient = {
    id: 'odd',
    name: 'odd',
    kind: 'ingredient',
    category: 'liqueur',
    forms: [{ id: 'standard', abvPercent: 30, animalOrigin: 'none' }],
  };
  const lines = resolve([[{ ...line('odd', 'odd', 50), unit: 'g' }, solid]]);
  const c = computeComposition(lines);

  assert.equal(c.alcoholMl, 0);
  assert.ok(c.issues.some((i) => i.kind === 'abv-without-density'));
});

test('an implausibly strong drink warns rather than passing quietly', () => {
  const overproof = ingredient('overproof', 'rum', { abvPercent: 75 });
  const lines = resolve([[line('rum', 'overproof', 90), overproof]]);
  const spec = computeDrinkSpec({ ...version, bitterness: 'none' }, lines);

  assert.ok(spec.warnings.some((w) => /above the 45% bound/.test(w)));
});

test('a drink flagged high proof does not warn', () => {
  const overproof = ingredient('overproof', 'rum', { abvPercent: 75 });
  const lines = resolve([[line('rum', 'overproof', 90), overproof]]);
  const spec = computeDrinkSpec({ ...version, bitterness: 'none', highProof: true }, lines);

  assert.equal(spec.warnings.filter((w) => /45% bound/.test(w)).length, 0);
});

test('a vegan claim is withheld while any form leaves animal origin undeclared', () => {
  // Isinglass, gelatine, carmine, honey and egg white are all invisible in an
  // ingredient's name. Defaulting an unknown to "none" would state as a fact
  // exactly the thing nobody checked.
  const undeclared: Ingredient = {
    id: 'mystery',
    name: 'mystery',
    kind: 'ingredient',
    category: 'wine',
    forms: [{ id: 'standard', abvPercent: 12 }],
  };
  const lines = resolve([[line('mystery', 'mystery', 90), undeclared]]);
  const spec = computeDrinkSpec(version, lines);

  assert.equal(spec.facets.diet.diets.includes('vegan'), false);
  assert.deepEqual(spec.facets.diet.undeclaredAnimalOrigin, ['mystery']);
});

// ---------------------------------------------------------------------------
// A brewed drink with something stirred in AFTER the brew.
//
// The rule "a brewed drink's final volume is its authored yield" was written
// for pour-over coffee, where the only two lines are the dose and the water and
// the yield is genuinely the whole of it. The first milk tea broke it: the milk
// never went through the brew, so it was outside the yield and outside the
// final volume, and every per-litre figure was computed against a denominator
// missing a third of the cup.
// ---------------------------------------------------------------------------

const leaf = ingredient('black-tea', 'tea', {
  abvPercent: 0,
  densityGPerMl: 0.4,
  densitySource: 'estimated',
});
const brewWater = ingredient('water', 'water', { abvPercent: 0, densityGPerMl: 1 });
const dairy = ingredient('milk', 'dairy', {
  abvPercent: 0,
  densityGPerMl: 1.0313,
  sugarGPer100: 5,
});

const gramLine = (id: string, ingredientRef: string, amount: number): IngredientLine => ({
  id,
  ingredientRef,
  formRef: 'standard',
  amount,
  unit: 'g',
});

const milkTeaLines: ResolvedLine[] = resolve([
  [gramLine('dose', 'black-tea', 10), leaf],
  [line('brew-water', 'water', 200), brewWater],
  [line('milk', 'milk', 60), dairy],
]);

const milkTea: DrinkVersion = {
  id: 'classic',
  label: 'Classic',
  defaultDrinks: 1,
  method: 'steeped',
  dilutionClass: 'none',
  bitterness: 'low',
  batchable: 'none',
  zeroProof: true,
  lines: milkTeaLines.map((r) => r.line),
  steps: [],
  brew: {
    method: 'steep',
    doseRef: 'dose',
    waterRef: 'brew-water',
    doseG: 10,
    waterMl: 200,
    waterTempC: 100,
    yieldMl: 180,
  },
};

test('a brewed drink counts what is added after the brew in its final volume', () => {
  const spec = computeDrinkSpec(milkTea, milkTeaLines);

  // The yield, plus the milk that never saw the filter. Not 180.
  close(spec.finalVolumeMl, 240);
});

test('a brewed drink with nothing added after the brew is still just its yield', () => {
  const withoutMilk = milkTeaLines.slice(0, 2);
  const spec = computeDrinkSpec({ ...milkTea, lines: withoutMilk.map((r) => r.line) }, withoutMilk);

  close(spec.finalVolumeMl, 180);
  // A measured yield is a measurement, so nothing here is an estimate — even
  // though the dose's own density is one.
  assert.equal(spec.finalVolumeEstimated, false);
});

test('a post-brew line carries its own uncertainty into the final volume', () => {
  const spec = computeDrinkSpec(milkTea, milkTeaLines);

  // The leaf's density is estimated, so the composition is; once a post-brew
  // line is part of the volume, the volume inherits that rather than claiming
  // the certainty of the yield alone.
  assert.equal(spec.finalVolumeEstimated, true);
});

// A brewed drink that then meets ice. The dilution acts on what leaves the
// brewer — the yield and whatever joins it — never on the dose and brew water,
// and it survives into the final volume. Getting either half wrong published
// an espresso martini undiluted.
test('a brewed drink that is shaken is diluted on its yield, not its brew water', () => {
  const spirit = ingredient('vodka', 'vodka', { abvPercent: 40, densityGPerMl: 0.94 });
  const lines: ResolvedLine[] = resolve([
    [gramLine('dose', 'black-tea', 10), leaf],
    [line('brew-water', 'water', 200), brewWater],
    [line('vodka', 'vodka', 60), spirit],
  ]);
  const spec = computeDrinkSpec(
    { ...milkTea, dilutionClass: 'shaken', zeroProof: false, lines: lines.map((r) => r.line) },
    lines,
  );

  // Basis 180 + 60 = 240; shaken takes half of it again.
  close(spec.dilution.dilutionMl, 120);
  close(spec.finalVolumeMl, 360);
  close(spec.alcohol.finalAbvPercent, (60 * 0.4 * 100) / 360);
});

test('a drink flagged zeroProof that computes above the bound is caught', () => {
  const extract = ingredient('vanilla', 'flavouring', {
    abvPercent: 35,
    densityGPerMl: 0.88,
  });
  const lines: ResolvedLine[] = resolve([
    [line('milk', 'milk', 250), dairy],
    [line('vanilla', 'vanilla', 5), extract],
  ]);
  const shake: DrinkVersion = {
    id: 'vanilla',
    label: 'Vanilla',
    defaultDrinks: 1,
    method: 'blended',
    dilutionClass: 'none',
    bitterness: 'none',
    batchable: 'none',
    zeroProof: true,
    lines: lines.map((r) => r.line),
    steps: [],
  };

  const spec = computeDrinkSpec(shake, lines);

  assert.ok(spec.alcohol.finalAbvPercent >= 0.5, 'fixture must cross the bound');
  assert.ok(
    spec.warnings.some((w) => w.includes('Flagged zeroProof')),
    `expected a zeroProof warning, got: ${spec.warnings.join(' | ')}`,
  );
});

// ---------------------------------------------------------------------------
// Fermentation changes what the ingredient list implies. The alcohol is in no
// line, so without this a ferment published 0% on its bar and left the energy
// of its declared alcohol out; and the sugar a yeast ate stayed in the figure.
// ---------------------------------------------------------------------------

const sweetWater = ingredient('sugar-water', 'syrup', {
  abvPercent: 0,
  densityGPerMl: 1,
  sugarGPer100: 10,
  per100Basis: 'ml',
});
const fermentLines: ResolvedLine[] = resolve([[line('base', 'sugar-water', 1000), sweetWater]]);
const ferment = (f: Partial<NonNullable<DrinkVersion['ferment']>>): DrinkVersion => ({
  id: 'classic',
  label: 'Classic',
  defaultDrinks: 4,
  method: 'fermented',
  dilutionClass: 'none',
  bitterness: 'none',
  batchable: 'none',
  lines: fermentLines.map((r) => r.line),
  steps: [],
  ferment: {
    stages: [{ id: 'f1', label: 'Primary', days: 5, tempC: [20, 24], sealed: false }],
    developsAlcohol: false,
    ...f,
  },
});

test('a yeast ferment is charged at least the sugar its declared alcohol came from', () => {
  const spec = computeDrinkSpec(
    ferment({ developsAlcohol: true, estimatedAbvRange: [1, 3] }),
    fermentLines,
  );
  // 250 ml a drink at the 2% midpoint: 5 ml ethanol, 3.945 g, from 7.72 g of sugar.
  const ethanolG = 250 * 0.02 * 0.789;
  close(spec.composition.sugarG, 25 - ethanolG / 0.511, 1e-2);
  close(spec.nutrition.alcoholKcal, ethanolG * 7, 1e-2);
  assert.equal(spec.bars.find((b) => b.key === 'strong')?.display, '1–3% ABV');
});

test('an authored residual sugar range sets the finished sugar outright', () => {
  const spec = computeDrinkSpec(
    ferment({ residualSugarGPerL: [20, 40], residualSugarNote: 'cited' }),
    fermentLines,
  );
  close(spec.sugarGPerL, 30, 1e-6);
  // 25 g in, 7.5 g left: the 17.5 g the ferment used is no longer energy.
  close(spec.nutrition.macroKcal, 7.5 * 4, 1e-6);
});

test('a ferment that MAKES sugar from starch adds no energy for it', () => {
  const spec = computeDrinkSpec(
    ferment({ residualSugarGPerL: [150, 150], residualSugarNote: 'cited' }),
    fermentLines,
  );
  close(spec.sugarGPerL, 150, 1e-6);
  close(spec.nutrition.macroKcal, 25 * 4, 1e-6);
});
