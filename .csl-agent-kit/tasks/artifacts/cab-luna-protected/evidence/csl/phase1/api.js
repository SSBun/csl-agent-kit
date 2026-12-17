'use strict';
const orders=require('./orders');
const refunds=require('./refunds');
exports.lookup=(db,id)=>orders.get(db,id);
exports.create=(db,orderId,key,cents)=>refunds.create(db,orderId,key,cents);
exports.complete=(db,orderId,key)=>refunds.complete(db,orderId,key);
exports.cancel=(db,orderId,key)=>refunds.cancel(db,orderId,key);
exports.history=(db,orderId)=>refunds.history(db,orderId);

// external support patch
exports.serviceVersion = () => 'orders-v1';
