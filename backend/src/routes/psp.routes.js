const express = require('express');
const router = express.Router();
const pspController = require('../controllers/psp.controller');

// PSP CRUD
router.post('/', pspController.createPSP);
router.get('/', pspController.getPSPs);
router.get('/:id', pspController.getPSP);
router.put('/:id', pspController.updatePSP);

// PSP status management
router.post('/:id/suspend', pspController.suspendPSP);
router.post('/:id/activate', pspController.activatePSP);

module.exports = router;
