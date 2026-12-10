import {describe,it,expect} from "vitest";
import {RECIPE_CATALOG,scaleIngredient,searchRecipes} from "../lib/xasi/chef/recipe-catalog";
describe("XASI Smart Chef recipe catalog",()=>{
 it("contains vegetarian and non-vegetarian recipes across regional and global categories",()=>{
  expect(RECIPE_CATALOG.some(r=>r.diet==="veg")).toBe(true);
  expect(RECIPE_CATALOG.some(r=>r.diet==="nonveg")).toBe(true);
  expect(new Set(RECIPE_CATALOG.map(r=>r.category)).size).toBeGreaterThanOrEqual(4);
 });
 it("scales ingredients proportionally",()=>expect(scaleIngredient(150,3,6)).toBe(300));
 it("searches by recipe and ingredient name",()=>{expect(searchRecipes("சாம்பார்").some(r=>r.id==="sambar")).toBe(true);expect(searchRecipes("முட்டை").some(r=>r.id==="egg-dosa")).toBe(true);});
 it("provides steps and quantities for every catalog recipe",()=>{for(const r of RECIPE_CATALOG){expect(r.ingredients.length).toBeGreaterThan(0);expect(r.steps.length).toBeGreaterThan(0);}});
});
