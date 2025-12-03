const ArbitraryBase = require('./arbitrary-base.js');

const {float64} = require('@grunmouse/binary');
const convert = require('../convert/index.js');


const FloatArbitrary = ArbitraryBase.extend(
	'FloatArbitrary',
	{
		defaultConfig:[],
		extend:function(opendown, openup){
			return this._super(
				{}, 
				{
					opendown:opendown,
					openup:openup
				}
			);
		}
	},
	{
		setup:convert.ensureFloatArgs,
		
		opendown:false,
		openup:false,
		
		init:function(min, max){
			let minIndex = float64.getIndex(min);
			let maxIndex = float64.getIndex(max);
			
			if(this.opendown){
				minIndex++;
			}
			
			if(this.openup){
				maxIndex--;
			}
			
			this.minIndex = minIndex;
			this.maxIndex = maxIndex;
			
			this._super(maxIndex - minIndex);
		},
		
		_convert:function(raw){
			let index = raw + this.minIndex;
			return float64.fromIndex(index);
		}
		
	}
);

const O_O = FloatArbitrary.extend({opendown:true, openup:true}, {});
const O_I = FloatArbitrary.extend({opendown:true}, {});
const I_I = FloatArbitrary;
const I_O = FloatArbitrary.extend({openup:true}, {});

const finite = O_O(Infinity, -Infinity);
const withInfinity = I_I(Infinity, -Infinity);

module.exports = {
	finite,
	withInfinity,
	'float':I_O,
	i_i:I_I,
	i_o:I_O,
	o_i:O_I,
	o_o:O_O
};