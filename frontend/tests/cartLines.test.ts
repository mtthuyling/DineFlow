import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addCartLine,type CartLine} from '../src/lib/cartLines.ts';
const line:CartLine={menu_item_id:'dish',name:'Món',quantity:2,size_id:null,topping_ids:[2,1],removed_ingredient_ids:[],note:' Ít cay '};
test('equivalent dish options merge even when selected in a different order',()=>{const rows=addCartLine([line],{...line,topping_ids:[1,2],quantity:3,note:'Ít cay'});assert.equal(rows.length,1);assert.equal(rows[0].quantity,5);assert.equal(line.quantity,2);});
test('different options remain separate and limits do not silently discard quantities',()=>{assert.equal(addCartLine([line],{...line,size_id:4}).length,2);assert.throws(()=>addCartLine([{...line,quantity:20}],line));});
