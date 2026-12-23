// bash-whitelist
//
// Gates every bash tool call. A command runs unprompted only if it exactly matches
// an entry in <agent dir>/bash-whitelist.json (~/.pi/agent by default), a JSON array of strings.
// Otherwise the user picks: allow once, always allow (saved to the whitelist), or deny
// with an optional note to the agent, sent as the block reason.
// Without a UI, unlisted commands are blocked.
import { getAgentDir, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PATH = join(getAgentDir(), "bash-whitelist.json");
const ONCE = "Allow once";
const ALWAYS = "Always allow";

function load(): string[] {
  return existsSync(PATH) ? JSON.parse(readFileSync(PATH, "utf8")) : [];
}

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event, ctx) => {
    if (event.toolName !== "bash") return;
    const command = event.input.command as string;
    const list = load();
    if (list.includes(command)) return;
    if (!ctx.hasUI) return { block: true, reason: "Not in bash whitelist (no UI to confirm)" };

    const choice = await ctx.ui.select(`Run bash command?\n\n  ${command}`, [ONCE, ALWAYS, "Deny"]);
    if (choice === ALWAYS) writeFileSync(PATH, JSON.stringify([...list, command], null, 2) + "\n");
    else if (choice !== ONCE) {
      const note = (await ctx.ui.input("Tell the agent why, or what to do instead (optional)"))?.trim();
      return { block: true, reason: note ? `Blocked by user: ${note}` : "Blocked by user" };
    }
  });
}
