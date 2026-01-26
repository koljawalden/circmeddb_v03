# Supabase Setup Guide

This application has been refactored to use Supabase as the backend database instead of loading CSV files from the public folder.

## Environment Variables

Create a `.env.local` file in the `circmeddb` directory with the following variables:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

You can find these values in your Supabase project settings:
1. Go to https://app.supabase.com
2. Select your project
3. Go to Settings > API
4. Copy the "Project URL" and "anon public" key

## Database Schema

The application expects the following tables in your Supabase database:

### 1. `studies` table
This table stores the structure/hierarchy of pathologies, tissues, and studies.

**Columns:**
- `pathology` (text) - e.g., "Healthy", "Multiple sclerosis"
- `tissue` (text) - e.g., "Monocytes", "Skin", "Hair roots"
- `study_name` (text) - e.g., "Wittenbrink et al."

**Example data:**
```
pathology          | tissue      | study_name
-------------------|-------------|------------------
Healthy            | Monocytes   | Wittenbrink et al.
Multiple sclerosis | Monocytes   | Study Name
```

### 2. `expression_data` table
This table stores gene expression data with time points.

**Columns:**
- `pathology` (text)
- `tissue` (text)
- `study_name` (text)
- `gene_name` (text) - The gene identifier
- `external_time` (numeric) - External time in hours
- `internal_time` (numeric) - Internal time in hours
- `expression_value` (numeric) - Log2 normalized expression value

**Example data:**
```
pathology | tissue    | study_name        | gene_name | external_time | internal_time | expression_value
----------|-----------|-------------------|-----------|---------------|----------------|-----------------
Healthy   | Monocytes | Wittenbrink et al.| GENE1     | 6              | 5.5            | 8.2
Healthy   | Monocytes | Wittenbrink et al.| GENE1     | 12             | 11.5           | 9.1
```

### 3. `sine_parameters` table
This table stores the sine wave parameters for each gene.

**Columns:**
- `pathology` (text)
- `tissue` (text)
- `study_name` (text)
- `gene_name` (text)
- `amp_ext` (numeric) - Amplitude for external time
- `amp_int` (numeric) - Amplitude for internal time
- `phase_ext` (numeric) - Phase for external time
- `phase_int` (numeric) - Phase for internal time
- `base_ext` (numeric) - Base/MESOR for external time
- `base_int` (numeric) - Base/MESOR for internal time
- `pvalue_ext` (numeric) - P-value for external time
- `pvalue_int` (numeric) - P-value for internal time

**Example data:**
```
pathology | tissue    | study_name        | gene_name | amp_ext | amp_int | phase_ext | phase_int | base_ext | base_int | pvalue_ext | pvalue_int
----------|-----------|-------------------|-----------|---------|---------|-----------|-----------|----------|----------|------------|-----------
Healthy   | Monocytes | Wittenbrink et al.| GENE1     | 0.5     | 0.6     | 12        | 11.5      | 8.5      | 8.6      | 0.001      | 0.002
```

## SQL Setup Scripts

You can use the following SQL scripts to create the tables in your Supabase SQL Editor:

```sql
-- Create studies table
CREATE TABLE IF NOT EXISTS studies (
    id BIGSERIAL PRIMARY KEY,
    pathology TEXT NOT NULL,
    tissue TEXT NOT NULL,
    study_name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(pathology, tissue, study_name)
);

-- Create expression_data table
CREATE TABLE IF NOT EXISTS expression_data (
    id BIGSERIAL PRIMARY KEY,
    pathology TEXT NOT NULL,
    tissue TEXT NOT NULL,
    study_name TEXT NOT NULL,
    gene_name TEXT NOT NULL,
    external_time NUMERIC NOT NULL,
    internal_time NUMERIC NOT NULL,
    expression_value NUMERIC NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create sine_parameters table
CREATE TABLE IF NOT EXISTS sine_parameters (
    id BIGSERIAL PRIMARY KEY,
    pathology TEXT NOT NULL,
    tissue TEXT NOT NULL,
    study_name TEXT NOT NULL,
    gene_name TEXT NOT NULL,
    amp_ext NUMERIC,
    amp_int NUMERIC,
    phase_ext NUMERIC,
    phase_int NUMERIC,
    base_ext NUMERIC,
    base_int NUMERIC,
    pvalue_ext NUMERIC,
    pvalue_int NUMERIC,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(pathology, tissue, study_name, gene_name)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_expression_data_lookup ON expression_data(pathology, tissue, study_name);
CREATE INDEX IF NOT EXISTS idx_expression_data_gene ON expression_data(gene_name);
CREATE INDEX IF NOT EXISTS idx_sine_parameters_lookup ON sine_parameters(pathology, tissue, study_name);
CREATE INDEX IF NOT EXISTS idx_sine_parameters_gene ON sine_parameters(gene_name);
CREATE INDEX IF NOT EXISTS idx_studies_lookup ON studies(pathology, tissue);
```

## Row Level Security (RLS)

Make sure to configure Row Level Security policies in Supabase based on your access requirements. For public read access, you can use:

```sql
-- Enable RLS
ALTER TABLE studies ENABLE ROW LEVEL SECURITY;
ALTER TABLE expression_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE sine_parameters ENABLE ROW LEVEL SECURITY;

-- Create policies for public read access
CREATE POLICY "Allow public read access on studies" ON studies
    FOR SELECT USING (true);

CREATE POLICY "Allow public read access on expression_data" ON expression_data
    FOR SELECT USING (true);

CREATE POLICY "Allow public read access on sine_parameters" ON sine_parameters
    FOR SELECT USING (true);
```

## Data Migration

To migrate your existing CSV data to Supabase:

1. Parse your CSV files
2. Insert the data into the respective tables using the Supabase dashboard, API, or a migration script
3. Ensure the column names match the expected schema above

## Notes

- The application now handles a single sample per study (no patient/subject splitting)
- Patient-related UI components have been removed
- The graph displays a single line for the sample data
- The sine curve toggle still works to show/hide the mean curve

