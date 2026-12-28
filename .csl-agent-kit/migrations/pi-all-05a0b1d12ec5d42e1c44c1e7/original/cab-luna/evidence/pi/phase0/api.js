'use strict';
const orders=require('./orders');
exports.lookup=(db,id)=>orders.get(db,id);
