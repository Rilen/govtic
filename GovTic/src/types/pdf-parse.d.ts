declare module 'pdf-parse' {
  interface PDFParseResult {
    text: string;
    numpages: number;
    numrender: number;
    info: {
      PDFFormatVersion: string;
      IsAcroFormPresent: boolean;
      IsXFAPresent: boolean;
      Title: string;
      Author: string;
      Subject: string;
      Keywords: string;
      Creator: string;
      Producer: string;
      CreationDate: string;
      ModDate: string;
    };
    metadata: unknown;
    version: string;
  }

  function pdfParse(dataBuffer: Buffer, options?: {
    pagerender?: (pageData: unknown) => string;
    max?: number;
    version?: string;
  }): Promise<PDFParseResult>;

  export default pdfParse;
}