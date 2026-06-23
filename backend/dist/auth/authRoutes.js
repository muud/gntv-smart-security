"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authController_1 = require("./authController");
const authMiddleware_1 = require("./authMiddleware");
const router = (0, express_1.Router)();
router.post('/login', authController_1.login);
router.post('/verify', authMiddleware_1.authenticateJWT, authController_1.verify);
exports.default = router;
