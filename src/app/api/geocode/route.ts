import { methodNotAllowed } from "@/server/http";
import { geocodeHandler } from "@/server/routes/handlers";

export const dynamic = "force-dynamic";

export const GET = geocodeHandler();
const notAllowed = () => methodNotAllowed("GET");
export { notAllowed as POST, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
