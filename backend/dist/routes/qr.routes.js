"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const qr_controller_1 = require("../controllers/qr.controller");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.post('/scan', auth_1.authenticateJWT, qr_controller_1.validateScan);
exports.default = router;
