import { useEffect, useState } from 'react';
import {
  OrciaInput,
  OrciaSelect,
  RgaaModalDialog,
} from '../design-system';
import { BILLING_TEAMS } from '../data/mockData';

interface NewSpaceModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, billingTeam: string) => void;
}

const MODAL_LABELS = {
  cancelButtonLabel: 'Annuler',
  submitButtonLabel: "Créer l'espace",
  closeButtonLabel: 'Fermer',
  cancelCta: 'Annuler',
  submitCta: "Créer l'espace",
  unsavedAlertTitle: 'Modifications non enregistrées',
  unsavedAlertMessage:
    "Vous avez commencé à saisir le nom de l'espace. Souhaitez-vous vraiment fermer sans créer l'espace ?",
  unsavedStayCta: "Continuer l'édition",
  unsavedDiscardCta: 'Abandonner',
} as const;

export function NewSpaceModal({ open, onClose, onCreate }: NewSpaceModalProps) {
  const [name, setName] = useState('');
  const [billingTeam, setBillingTeam] = useState<string>(BILLING_TEAMS[0]);

  useEffect(() => {
    if (open) {
      setName('');
      setBillingTeam(BILLING_TEAMS[0]);
    }
  }, [open]);

  const trimmed = name.trim();

  const handleSubmit = () => {
    if (!trimmed) return;
    onCreate(trimmed, billingTeam);
    onClose();
  };

  return (
    <RgaaModalDialog
      testId="new-space-modal"
      isOpen={open}
      title="Nouvel espace"
      isDirty={trimmed.length > 0}
      submitDisabled={!trimmed}
      disabledReason="Veuillez saisir un nom pour cet espace."
      labels={MODAL_LABELS}
      onClose={onClose}
      onDiscardChanges={() => setName('')}
      onSubmit={handleSubmit}
    >
      <div className="space-y-4">
        <label className="orcia-ds-label" htmlFor="space-name-input">
          <span>Nom de l'espace</span>
          <OrciaInput
            id="space-name-input"
            autoFocus
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex. Refonte Facturation, Données Fournisseurs…"
          />
        </label>

        <label className="orcia-ds-label" htmlFor="space-billing-team">
          <span>Équipe de facturation</span>
          <OrciaSelect
            id="space-billing-team"
            value={billingTeam}
            onChange={(e) => setBillingTeam(e.target.value)}
          >
            {BILLING_TEAMS.map((team) => (
              <option key={team} value={team}>
                {team}
              </option>
            ))}
          </OrciaSelect>
        </label>

        <p
          className="text-xs leading-relaxed m-0"
          style={{ color: 'var(--color-muted-foreground)' }}
        >
          L’espace est créé sans pack activé par défaut. Vous pourrez activer vos
          packs et relier vos sources juste après sa création.
        </p>
      </div>
    </RgaaModalDialog>
  );
}
