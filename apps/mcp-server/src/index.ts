/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 3001;

const server = createApp().listen(PORT, "0.0.0.0", () => {
    console.log(`MCP Server running on port ${PORT}`);
});

// Cloud Run sends SIGTERM before stopping an instance; let open requests finish.
process.on("SIGTERM", () => {
    server.close(() => process.exit(0));
});
