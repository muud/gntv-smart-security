"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const attendance_controller_1 = require("../controllers/attendance.controller");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.get('/history', auth_1.authenticateJWT, attendance_controller_1.getHistory);
exports.default = router;
