/**
 * i18n type definitions — extracted from translations.ts for separation
 * of concerns. Allows other modules to import types without pulling the
 * full translation data (which is ~4KB of strings).
 */

export type Locale = 'eng' | 'fra' | 'zho-Hans' | 'zho-Hant'

export interface LocaleMeta {
  code: Locale
  label: string
  nativeLabel: string
  flag: string
}

export type TranslationKey =
  | 'hero_eyebrow'
  | 'hero_title_1'
  | 'hero_title_2_em'
  | 'hero_lede'
  | 'hero_cta_primary'
  | 'hero_cta_secondary'
  | 'section_01_label'
  | 'section_01_title_pre'
  | 'section_01_title_em'
  | 'section_01_title_post'
  | 'section_01_lede'
  | 'section_05_label'
  | 'section_05_title_pre'
  | 'section_05_title_em'
  | 'section_05_title_post'
  | 'section_05_lede_prefix'
  | 'section_05_lede_link'
  | 'cta_title_pre'
  | 'cta_title_em'
  | 'cta_title_post'
  | 'language_switcher_label'
  | 'language_switcher_help'
  // /datasets — registers discovery hub
  | 'datasets_eyebrow'
  | 'datasets_title_pre'
  | 'datasets_title_em'
  | 'datasets_title_post'
  | 'datasets_lede'
  | 'datasets_filter_label'
  | 'datasets_filter_language'
  | 'datasets_filter_language_any'
  | 'datasets_filter_publisher'
  | 'datasets_filter_publisher_any'
  | 'datasets_filter_include_superseded'
  | 'datasets_filter_reset'
  | 'datasets_filter_count'
  | 'datasets_filter_empty'
  | 'datasets_concepts'
  | 'datasets_updated'
  | 'datasets_languages'
  | 'datasets_status_current'
  | 'datasets_status_superseded'
  | 'datasets_status_historical'
  | 'datasets_status_working'
  | 'datasets_bulk'
  | 'datasets_api'
  | 'datasets_manifest'
  | 'datasets_source'
  | 'datasets_catalog_title'
  | 'datasets_catalog_body'
  | 'datasets_federated_title'
  | 'datasets_federated_lede'
  | 'datasets_federated_config'
  | 'datasets_federated_query'
  | 'datasets_federated_docs'
  | 'datasets_federated_readme'
  | 'datasets_federated_config_ref'
  | 'datasets_federated_site_docs'

export type TranslationSet = Record<TranslationKey, string>
