'use strict';
// Keep extraction fixtures offline while exercising the worker's decision validation.
module.exports = ({reviews}) => ({decisions:reviews.map(({index})=>({index,action:'keep',match:-1}))});
