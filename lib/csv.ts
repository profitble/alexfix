export function parseCSVLine(line: string): string[] {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];
    
    if (char === '"' && inQuotes && nextChar === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export async function validateCSVFile(file: File): Promise<{ valid: boolean; error?: string }> {
  if (!file.name.toLowerCase().endsWith('.csv')) {
    return { valid: false, error: 'Please select a CSV file' };
  }

  try {
    const text = await file.text();
    const lines = text.split('\n').filter(line => line.trim().length > 0);
    
    if (lines.length === 0) {
      return { valid: false, error: 'CSV file is empty' };
    }

    if (lines.length < 2) {
      return { valid: false, error: 'CSV must contain headers and at least one row' };
    }

    if (!lines[0].includes(',')) {
      return { valid: false, error: 'CSV format appears invalid' };
    }

    return { valid: true };
  } catch {
    return { valid: false, error: 'Failed to read CSV file' };
  }
}

