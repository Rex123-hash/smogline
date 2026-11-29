import { methodNotAllowed } from "@/server/http";
import { intakeHandler } from "@/server/routes/handlers";

export const dynamic = "force-dynamic";

export const POST = intakeHandler();
const notAllowed = () => methodNotAllowed("POST");
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
