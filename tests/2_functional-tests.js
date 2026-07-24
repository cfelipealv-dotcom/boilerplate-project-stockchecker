const chaiHttp = require('chai-http');
const chai = require('chai');
const assert = chai.assert;
const server = require('../server');

chai.use(chaiHttp);

suite('Functional Tests', function() {
	this.timeout(10000);

	let likesAfterFirstLike = 0;

	test('View one stock', function(done) {
		chai
			.request(server)
			.get('/api/stock-prices')
			.query({ stock: 'GOOG' })
			.end(function(err, res) {
				assert.equal(res.status, 200);
				assert.property(res.body, 'stockData');
				assert.equal(res.body.stockData.stock, 'GOOG');
				assert.isNumber(res.body.stockData.price);
				assert.isNumber(res.body.stockData.likes);
				done();
			});
	});

	test('View one stock and like', function(done) {
		chai
			.request(server)
			.get('/api/stock-prices')
			.query({ stock: 'GOOG', like: true })
			.end(function(err, res) {
				assert.equal(res.status, 200);
				assert.property(res.body, 'stockData');
				assert.equal(res.body.stockData.stock, 'GOOG');
				assert.isNumber(res.body.stockData.price);
				assert.isNumber(res.body.stockData.likes);
				likesAfterFirstLike = res.body.stockData.likes;
				done();
			});
	});

	test('View same stock and like again (same IP)', function(done) {
		chai
			.request(server)
			.get('/api/stock-prices')
			.query({ stock: 'GOOG', like: true })
			.end(function(err, res) {
				assert.equal(res.status, 200);
				assert.property(res.body, 'stockData');
				assert.equal(res.body.stockData.stock, 'GOOG');
				assert.isNumber(res.body.stockData.price);
				assert.equal(res.body.stockData.likes, likesAfterFirstLike);
				done();
			});
	});

	test('View two stocks', function(done) {
		chai
			.request(server)
			.get('/api/stock-prices')
			.query({ stock: ['GOOG', 'MSFT'] })
			.end(function(err, res) {
				assert.equal(res.status, 200);
				assert.property(res.body, 'stockData');
				assert.isArray(res.body.stockData);
				assert.lengthOf(res.body.stockData, 2);
				assert.isNumber(res.body.stockData[0].price);
				assert.isNumber(res.body.stockData[1].price);
				assert.isNumber(res.body.stockData[0].rel_likes);
				assert.equal(res.body.stockData[0].rel_likes, -res.body.stockData[1].rel_likes);
				done();
			});
	});

	test('View two stocks and like', function(done) {
		chai
			.request(server)
			.get('/api/stock-prices')
			.query({ stock: ['GOOG', 'MSFT'], like: true })
			.end(function(err, res) {
				assert.equal(res.status, 200);
				assert.property(res.body, 'stockData');
				assert.isArray(res.body.stockData);
				assert.lengthOf(res.body.stockData, 2);
				assert.isNumber(res.body.stockData[0].price);
				assert.isNumber(res.body.stockData[1].price);
				assert.isNumber(res.body.stockData[0].rel_likes);
				assert.equal(res.body.stockData[0].rel_likes, -res.body.stockData[1].rel_likes);
				done();
			});
	});

});
