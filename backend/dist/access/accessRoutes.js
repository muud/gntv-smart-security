"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const accessController_1 = require("./accessController");
const authMiddleware_1 = require("../auth/authMiddleware");
const router = (0, express_1.Router)();
router.post('/gate', authMiddleware_1.authenticateJWT, accessController_1.verifyGateAccess);
exports.default = router;
