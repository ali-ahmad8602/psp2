const express = require('express');
const router = express.Router();
const loanController = require('../controllers/loan.controller');

// Loan request
router.post('/request', loanController.requestLoan);
router.post('/precheck', loanController.preCheck);

// Loan CRUD
router.get('/', loanController.getLoans);
router.get('/:id', loanController.getLoan);

// Loan actions
router.post('/:id/repay', loanController.repayLoan);
router.get('/:id/yield', loanController.getYieldDue);

module.exports = router;
