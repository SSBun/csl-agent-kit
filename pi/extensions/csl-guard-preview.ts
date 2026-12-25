import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { guardOverlayOptions, runtimePreview } from "../lib/guard-runtime-preview.ts";

export default function guardPreview(pi: ExtensionAPI): void {
	pi.registerCommand("guard-preview", {
		description: "Preview the Guard panel with sample data",
		handler: async (args, ctx) => {
			if (ctx.mode !== "tui") { ctx.ui.notify("Guard preview requires Pi interactive mode.", "error"); return; }
			if (!["", "working", "runtime"].includes(args.trim())) return ctx.ui.notify("Use /guard-preview for sample data.", "info");
			let inspector: ReturnType<typeof runtimePreview> | undefined;
			try {
				await ctx.ui.custom<void>((tui, theme, _keys, done) => {
					inspector = runtimePreview(tui, theme, done);
					return inspector;
				}, { overlay: true, overlayOptions: guardOverlayOptions });
			} finally { inspector?.dispose(); }
		},
	});
}
