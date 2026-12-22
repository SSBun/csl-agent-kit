'use strict';
const orders=require('./orders');
const refunds=require('./refunds');
exports.lookup=(db,id)=>orders.get(db,id);
exports.create=refunds.create;
exports.complete=refunds.complete;
exports.cancel=refunds.cancel;
exports.history=refunds.history;
