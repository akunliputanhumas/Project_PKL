import { createJadwalFormView } from "./jadwal-form.js";
import { createDetailView } from "./detail.js";
import { createWhatsAppView } from "./whatsapp.js";
import { createSettingsView } from "./settings.js";

export function createPagesViews(ctx) {
  const settingsView = createSettingsView(ctx);
  const sharedCtx = {
    ...ctx,
    openOrgSettingsPage: settingsView.openOrgSettingsPage
  };
  const jadwalForm = createJadwalFormView(sharedCtx);
  const waView = createWhatsAppView(sharedCtx);
  const detailView = createDetailView({
    ...sharedCtx,
    openScheduleFormPage: jadwalForm.openScheduleFormPage,
    openWhatsAppPage: waView.openWhatsAppPage
  });

  return {
    ...jadwalForm,
    ...detailView,
    ...waView,
    ...settingsView
  };
}
