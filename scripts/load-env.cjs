// Match Next's environment precedence for standalone Prisma and ERP commands.
require("@next/env").loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
