'use client'

import React, { useState } from 'react';
import { Contrat } from '@/lib/api';
import { Building2, FileText } from 'lucide-react';
import { ContratStatusBadge } from "@/components/atoms/ContratStatusBadge";
import { ContratDownloadButton } from "@/components/atoms/ContratDownloadButton";
import { Pagination } from "@/components/molecules/pagination";
import { useTranslation } from '@/lib/i18n';
import { translatePropertyType } from '@/lib/utils';

interface ContratListProps {
  contrats: Contrat[];
  onViewDetails?: (contrat: Contrat) => void;
  showDownload?: boolean;
  showHeader?: boolean;
  emptyMessage?: string;
}

const ITEMS_PER_PAGE = 5;

const formatDate = (dateStr?: string | null, lang: string = 'fr') => {
  const locale = lang === 'en' ? 'en-US' : 'fr-FR';
  if (!dateStr) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(locale);
  }
  return new Date(dateStr).toLocaleDateString(locale);
};

export function ContratList({
  contrats,
  onViewDetails,
  showDownload = true,
  showHeader = true,
  emptyMessage,
}: ContratListProps) {
  const { t, lang } = useTranslation();
  const [currentPage, setCurrentPage] = useState(1);
  const [prevContrats, setPrevContrats] = useState(contrats);

  if (contrats !== prevContrats) {
    setPrevContrats(contrats);
    setCurrentPage(1);
  }

  if (!contrats || contrats.length === 0) {
    const message = emptyMessage || t("proprietaire_pages.contrats.empty", "Aucun contrat trouvé.");
    if (!showHeader) {
      return (
        <div className="text-center p-12 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
          <p className="text-slate-500 dark:text-slate-400">{message}</p>
        </div>
      );
    }
    return (
      <div className="panel" style={{ textAlign: 'center', padding: '3rem' }}>
        <p>{message}</p>
      </div>
    );
  }

  const totalPages = Math.ceil(contrats.length / ITEMS_PER_PAGE);
  const safeCurrentPage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
  const paginatedContrats = contrats.slice(
    (safeCurrentPage - 1) * ITEMS_PER_PAGE,
    safeCurrentPage * ITEMS_PER_PAGE
  );

  const tableContent = (
    <>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th className="uppercase">{t("admin.contrats.col_property", "BIEN")}</th>
              <th className="uppercase">{t("admin.contrats.col_type", "TYPE")}</th>
              <th className="uppercase">{t("admin.contrats.col_start_date", "DATE DE DÉBUT")}</th>
              <th className="uppercase">
                {showHeader
                  ? t("locataire_pages.contrat.col_rent", "LOYER")
                  : t("proprietaire_pages.contrats.col_amount", "MONTANT")}
              </th>
              <th className="uppercase">{t("admin.contrats.col_status", "STATUT")}</th>
              <th className="uppercase">{t("admin.contrats.col_actions", "ACTIONS")}</th>
            </tr>
          </thead>
          <tbody>
            {paginatedContrats.map((contrat) => {
              const montant =
                contrat.type_contrat === 'ACHAT'
                  ? (contrat.prix ?? contrat.loyer)
                  : (contrat.loyer ?? contrat.prix);
              const tenantName = [contrat.locataire_prenoms, contrat.locataire_nom]
                .filter(Boolean)
                .join(' ');
              const contractTypeLabel =
                contrat.type_contrat === 'ACHAT'
                  ? t("proprietaire_pages.contrats.type_achat", "Achat")
                  : t("proprietaire_pages.contrats.type_location", "Location");

              return (
                <tr key={contrat.id}>
                  <td>
                    <div className="property" style={{ gap: '12px', alignItems: 'center' }}>
                      <div className="property-icon bg-primary" style={{ width: '28px', height: '28px', flexShrink: 0 }}>
                        <Building2 size={14} />
                      </div>
                      <div className="property-info">
                        <strong style={{ fontSize: '12px' }}>{contrat.bien_titre}</strong>
                        {tenantName && <span>{tenantName}</span>}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span>{translatePropertyType(contrat.bien_type, t, true)}</span>
                    {contrat.type_contrat && (
                      <small className="block text-[10px] text-slate-400 dark:text-slate-500">
                        {contractTypeLabel}
                      </small>
                    )}
                  </td>
                  <td>{formatDate(contrat.date_debut, lang)}</td>
                  <td>
                    <strong>
                      {montant
                        ? `${parseFloat(montant as string).toLocaleString('fr-FR', { maximumFractionDigits: 0 })} Ar`
                        : '-'}
                    </strong>
                  </td>
                  <td>
                    <ContratStatusBadge statut={contrat.statut} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {onViewDetails ? (
                        <button className="link-button" onClick={() => onViewDetails(contrat)} style={{ padding: 0 }}>
                          <FileText size={14} /> {t("forms.view", "Voir")}
                        </button>
                      ) : (
                        <span style={{ fontSize: '12px', color: '#9aa3b0' }}>-</span>
                      )}
                      {showDownload && (
                        <ContratDownloadButton
                          contratId={contrat.id}
                          typeContrat={contrat.type_contrat}
                          clientName={tenantName}
                          bienTitle={contrat.bien_titre}
                          variant="icon"
                          size="sm"
                        />
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={safeCurrentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
    </>
  );

  if (!showHeader) {
    return tableContent;
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{t("locataire_pages.contrat.list_title", "Mes contrats de location")}</h2>
          <p>{t("locataire_pages.contrat.list_sub", "Liste de tous vos contrats et baux")}</p>
        </div>
      </div>
      {tableContent}
    </section>
  );
}
