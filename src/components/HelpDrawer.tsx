import {
  OrciaButton,
  OrciaDrawer,
  OrciaIcon,
  useResponsiveBreakpoint,
} from '../design-system';
import { AppRoute } from '../types';
import { getHelpContentForRoute } from '../data/mockData';

interface HelpDrawerProps {
  open: boolean;
  route: AppRoute;
  onClose: () => void;
  onOpenFullHelp: () => void;
}

export function HelpDrawer({
  open,
  route,
  onClose,
  onOpenFullHelp,
}: HelpDrawerProps) {
  const { isDesktop } = useResponsiveBreakpoint();
  const doc = getHelpContentForRoute(route);

  return (
    <OrciaDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      side="right"
      mode={isDesktop ? 'docked' : 'overlay'}
      title="Aide contextuelle"
      closeLabel="Fermer l'aide"
      testId="orcia-help-drawer"
      footer={
        <OrciaButton
          variant="secondary"
          size="sm"
          onClick={onOpenFullHelp}
          className="w-full justify-between"
        >
          <span>Ouvrir le centre d'aide</span>
          <OrciaIcon name="externalLink" size={13} />
        </OrciaButton>
      }
    >
      <div className="p-4 space-y-4">
        <div className="orcia-help-section-card orcia-help-section-card--active">
          <h3
            className="text-sm font-semibold m-0"
            style={{ color: 'var(--color-foreground)' }}
          >
            {doc.title}
          </h3>
          <p
            className="mt-1.5 mb-0 text-xs leading-relaxed"
            style={{ color: 'var(--color-muted-foreground)' }}
          >
            {doc.summary}
          </p>
        </div>

        <div className="space-y-2.5">
          {doc.points.map((pt, index) => (
            <div key={index} className="orcia-help-section-card">
              <h4
                className="text-xs font-semibold m-0"
                style={{ color: 'var(--color-foreground)' }}
              >
                {pt.heading}
              </h4>
              <p
                className="mt-1 mb-0 text-xs leading-relaxed"
                style={{ color: 'var(--color-muted-foreground)' }}
              >
                {pt.text}
              </p>
            </div>
          ))}
        </div>

        <div
          className="rounded-lg border p-3 flex items-start gap-2.5"
          style={{
            backgroundColor: 'var(--color-help-example-bg)',
            borderColor: 'var(--color-help-example-border)',
            color: 'var(--color-help-example-text)',
          }}
        >
          <span
            className="shrink-0 mt-0.5"
            style={{ color: 'var(--color-help-example-title)' }}
          >
            <OrciaIcon name="lightbulb" size={14} />
          </span>
          <p className="m-0 text-xs leading-relaxed">{doc.tip}</p>
        </div>
      </div>
    </OrciaDrawer>
  );
}
