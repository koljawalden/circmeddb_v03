# Supabase Data Setup Tutorial

This tutorial explains how to structure and upload your data to Supabase so that the CircMedDB application can load genes directly from the backend.

## Overview

The application expects two main tables:
1. **expressionData** - Contains gene expression values over time
2. **sineVars** - Contains sine wave parameters (amplitude, phase, base, p-value) for each gene

## Table 1: expressionData

This table stores gene expression data in a **wide format** where each gene is a column.

### Required Structure

The table should have the following columns:

| Column Name | Type | Description | Example |
|------------|------|-------------|---------|
| `external_time` | NUMERIC | External time in hours | 6, 12, 18, 24, ... |
| `internal_time` | NUMERIC | Internal time in hours | 5.5, 11.5, 17.5, ... |
| `[GENE_NAME]` | NUMERIC | Expression value for each gene (log2 normalized) | 8.2, 9.1, 7.8, ... |

**Important Notes:**
- The first two columns must be time columns (external_time and internal_time)
- All subsequent columns represent different genes
- Each row represents one time point
- Gene column names should match exactly with gene names in the `sineVars` table

### Example Data Structure

```
external_time | internal_time | GENE1 | GENE2 | GENE3 | ... | GENE_N
--------------|---------------|-------|-------|-------|-----|--------
6             | 5.5           | 8.2   | 7.5   | 9.1   | ... | 6.8
12            | 11.5          | 9.1   | 8.2   | 9.8   | ... | 7.2
18            | 17.5          | 8.5   | 7.8   | 8.9   | ... | 6.9
24            | 23.5          | 8.8   | 8.5   | 9.5   | ... | 7.1
...
```

### Creating the Table in Supabase

1. Go to your Supabase project dashboard
2. Navigate to **Table Editor**
3. Click **New Table**
4. Name it `expressionData` (case-sensitive!)
5. Add columns:
   - `external_time` (type: numeric)
   - `internal_time` (type: numeric)
   - Then add one column for each gene (type: numeric)
   - Column names should match your gene identifiers exactly

**Alternative: Upload via CSV**

1. Prepare your CSV file with:
   - First column: `external_time`
   - Second column: `internal_time`
   - Remaining columns: Gene names (one per column)
2. In Supabase Table Editor, click **Import data via CSV**
3. Select your CSV file
4. Map columns appropriately
5. Ensure the table name is exactly `expressionData`

## Table 2: sineVars

This table stores sine wave parameters for each gene in a **long format** (one row per gene).

### Required Structure

| Column Name | Type | Description | Example |
|------------|------|-------------|---------|
| `CycID` | TEXT | Gene identifier/name | "GENE1", "GENE2", etc. |
| `AMP_ext` | NUMERIC | Amplitude for external time | 0.5 |
| `AMP_int` | NUMERIC | Amplitude for internal time | 0.6 |
| `Phase_ext` | NUMERIC | Phase for external time | 12.0 |
| `Phase_int` | NUMERIC | Phase for internal time | 11.5 |
| `Base_ext` | NUMERIC | Base/MESOR for external time | 8.5 |
| `Base_int` | NUMERIC | Base/MESOR for internal time | 8.6 |
| `Pvalue_ext` | NUMERIC | P-value for external time | 0.001 |
| `Pvalue_int` | NUMERIC | P-value for internal time | 0.002 |

**Important Notes:**
- The gene identifier column can be named `CycID`, `gene_name`, `Gene`, or similar
- The application will automatically detect the gene column
- Gene names in `CycID` must match the column names in `expressionData` table

### Example Data Structure

```
CycID  | AMP_ext | AMP_int | Phase_ext | Phase_int | Base_ext | Base_int | Pvalue_ext | Pvalue_int
-------|---------|---------|-----------|-----------|----------|----------|------------|-----------
GENE1  | 0.5     | 0.6     | 12.0      | 11.5      | 8.5      | 8.6      | 0.001      | 0.002
GENE2  | 0.4     | 0.5     | 13.0      | 12.5      | 7.8      | 7.9      | 0.003      | 0.004
GENE3  | 0.6     | 0.7     | 11.0      | 10.5      | 9.2      | 9.3      | 0.0005     | 0.001
...
```

### Creating the Table in Supabase

1. Go to **Table Editor**
2. Click **New Table**
3. Name it `sineVars` (case-sensitive!)
4. Add the columns as listed above
5. Set `CycID` as a unique constraint (optional but recommended)

**Alternative: Upload via CSV**

1. Prepare your CSV file matching the structure above
2. Use **Import data via CSV** in Supabase
3. Ensure the table name is exactly `sineVars`

## Column Name Variations

The application is flexible and will automatically detect column names. It looks for:

### For expressionData:
- Time columns: Any column containing "external" and "time", or "internal" and "time"
- Gene columns: All other columns (excluding time columns, id, pathology, tissue, study)

### For sineVars:
- Gene column: `CycID`, `gene_name`, `Gene`, or the first column
- Amplitude: Columns containing "amp" and "ext"/"int"
- Phase: Columns containing "phase" and "ext"/"int"
- Base: Columns containing "base" and "ext"/"int"
- P-value: Columns containing "pvalue" and "ext"/"int"

## Data Import Methods

### Method 1: CSV Import (Recommended)

1. **Prepare your CSV files:**
   - `expressionData.csv` - Wide format with genes as columns
   - `sineVars.csv` - Long format with one row per gene

2. **In Supabase:**
   - Go to Table Editor
   - Click on the table name
   - Click **Import data via CSV**
   - Upload your CSV file
   - Map columns if needed
   - Click **Import**

### Method 2: Manual Entry

1. Create the table structure first
2. Use the Table Editor to manually enter rows
3. Or use the SQL Editor to insert data

### Method 3: SQL Import

You can use the SQL Editor in Supabase to insert data directly:

```sql
-- Example: Insert expression data
INSERT INTO "expressionData" (external_time, internal_time, GENE1, GENE2)
VALUES 
  (6, 5.5, 8.2, 7.5),
  (12, 11.5, 9.1, 8.2),
  (18, 17.5, 8.5, 7.8);

-- Example: Insert sine parameters
INSERT INTO "sineVars" (CycID, AMP_ext, AMP_int, Phase_ext, Phase_int, Base_ext, Base_int, Pvalue_ext, Pvalue_int)
VALUES 
  ('GENE1', 0.5, 0.6, 12.0, 11.5, 8.5, 8.6, 0.001, 0.002),
  ('GENE2', 0.4, 0.5, 13.0, 12.5, 7.8, 7.9, 0.003, 0.004);
```

## Row Level Security (RLS)

Make sure RLS policies allow reading from your tables:

1. Go to **Authentication** > **Policies** in Supabase
2. For each table (`expressionData` and `sineVars`):
   - Click **New Policy**
   - Choose **For SELECT operations**
   - Name it "Allow public read access"
   - Use this SQL:
   ```sql
   CREATE POLICY "Allow public read access" ON "expressionData"
     FOR SELECT USING (true);
   
   CREATE POLICY "Allow public read access" ON "sineVars"
     FOR SELECT USING (true);
   ```

Or run this in the SQL Editor:

```sql
-- Enable RLS
ALTER TABLE "expressionData" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sineVars" ENABLE ROW LEVEL SECURITY;

-- Create policies for public read access
CREATE POLICY "Allow public read access on expressionData" 
  ON "expressionData" FOR SELECT USING (true);

CREATE POLICY "Allow public read access on sineVars" 
  ON "sineVars" FOR SELECT USING (true);
```

## Verification

After setting up your tables, use the validation button (🔍 Validate Supabase Tables) in the application to verify:

1. Tables are accessible
2. Column names are correct
3. Data is loading properly

## Common Issues and Solutions

### Issue: "Table not found"
- **Solution**: Check table name is exactly `expressionData` or `sineVars` (case-sensitive)
- Use the validation tool to see available tables

### Issue: "Genes not loading"
- **Solution**: 
  - Verify gene names in `sineVars.CycID` match column names in `expressionData`
  - Check that the gene column in `sineVars` is named `CycID`, `gene_name`, or similar
  - Ensure RLS policies allow read access

### Issue: "No data found"
- **Solution**:
  - Check that your tables have data (use validation tool)
  - Verify column names match expected patterns
  - Check browser console for specific error messages

### Issue: "Column not found"
- **Solution**:
  - Ensure time columns are named `external_time` and `internal_time` (or contain these words)
  - Verify gene column names match between both tables

## Data Format Conversion

If your original data was in a different format, here's how to convert:

### From Long Format to Wide Format (expressionData)

**Original (Long):**
```
time | gene  | value
-----|-------|------
6    | GENE1 | 8.2
6    | GENE2 | 7.5
12   | GENE1 | 9.1
12   | GENE2 | 8.2
```

**Converted (Wide):**
```
external_time | internal_time | GENE1 | GENE2
--------------|---------------|-------|------
6             | 5.5           | 8.2   | 7.5
12            | 11.5          | 9.1   | 8.2
```

You can use Python, R, or Excel to pivot/transpose your data.

## Example Python Script for Data Conversion

```python
import pandas as pd

# If your data is in long format
df_long = pd.read_csv('expression_data_long.csv')

# Pivot to wide format
df_wide = df_long.pivot_table(
    index=['external_time', 'internal_time'],
    columns='gene',
    values='value'
).reset_index()

# Save as CSV
df_wide.to_csv('expressionData.csv', index=False)
```

## Next Steps

1. Set up both tables in Supabase
2. Import your data
3. Configure RLS policies
4. Test using the validation button
5. Select a gene in the application to verify data loads correctly

## Support

If you encounter issues:
1. Check the browser console (F12) for error messages
2. Use the validation tool to verify table structure
3. Ensure column names match the patterns described above
4. Verify RLS policies are set correctly

