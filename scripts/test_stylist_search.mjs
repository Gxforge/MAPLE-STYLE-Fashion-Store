import assert from 'node:assert/strict';
import { build } from 'esbuild';
const result = await build({ entryPoints: ['src/lib/stylistSearch.ts'], bundle: true, platform: 'node', format: 'cjs', write: false });
const module = { exports: {} };
new Function('module', 'exports', result.outputFiles[0].text)(module, module.exports);
const { searchStylistProducts } = module.exports;
const product = (overrides) => ({ sku:'MAP-000', title:'', brand:'', category_id:'', department:'mujer', fit_note:'', description:'', badge_text:'', sizes:['S','M'], sold_out_sizes:[], colors:[], currency:'USD', price:17, featured:false, sort_order:0, status:'active', ...overrides });
const inventory = [
  product({ sku:'B1', title:'Blusa Satén Negra', category_id:'blusas-corsets', colors:['Negro'] }),
  product({ sku:'B2', title:'Top Vino con Encaje', category_id:'blusas-corsets', colors:['Vino'] }),
  product({ sku:'D1', title:'Vestido Largo Negro Bustier', category_id:'vestidos-largos', colors:['Negro'], featured:true }),
  product({ sku:'D2', title:'Vestido Corto Blanco', category_id:'vestidos-cortos', fit_note:'Lazo largo al cuello' }),
  product({ sku:'R1', title:'Reloj Casio Azul', category_id:'relojes', department:'relojes_accesorios', sizes:['Única'], colors:['Azul'], price:62 }),
  product({ sku:'H1', title:'Blusa oculta', category_id:'blusas-corsets', status:'hidden' }),
  product({ sku:'S1', title:'Blusa agotada', category_id:'blusas-corsets', status:'sold_out' }),
  product({ sku:'B3', title:'Blusa Crema', category_id:'blusas-corsets', sizes:['S'], sold_out_sizes:['S'], colors:['Crema'] }),
];
const search = q => searchStylistProducts(inventory, q, 350);
const skus = q => search(q).products.map(p => p.sku);
assert.deepEqual(skus('blusa'), ['B1','B3','B2']);
assert.deepEqual(skus('bluza'), skus('blusa'));
assert.equal(search('blsua').correctedQuery, 'blusa');
assert.deepEqual(skus('blusa negra'), ['B1']);
assert.deepEqual(skus('blusa talla S'), ['B1','B2']);
assert.deepEqual(skus('vestido rojo'), []);
assert.deepEqual(skus('vestido largo'), ['D1']);
assert.deepEqual(skus('reloj casio'), ['R1']);
assert.deepEqual(skus('blusa 42'), []);
assert.deepEqual(skus('zzzzzzzzz'), []);
assert.deepEqual(skus('reloj $17'), []);
assert(!skus('blusa').includes('D1'));
console.log('Pruebas del asistente: 12 verificaciones correctas.');
