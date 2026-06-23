"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const attendanceController_1 = require("./attendanceController");
const authMiddleware_1 = require("../auth/authMiddleware");
const router = (0, express_1.Router)();
router.post('/scan', authMiddleware_1.authenticateJWT, attendanceController_1.scanQR);
router.get('/history/:employee_id', authMiddleware_1.authenticateJWT, attendanceController_1.getHistory);
exports.default = router;
