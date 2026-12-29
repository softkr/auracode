# Synthetic example: filling an Italian visa AcroForm

This case demonstrates PDF field mapping only. The person, identity document, employer, and contact details are all synthetic data and cannot be submitted in a real application. Keep the original PDF and write into the existing AcroForm fields. Do not add a cover or explanation page to the official form.

Example files:

- `../templates/form-fill-acroform/cases/italy-schengen-visa-example/field_values.case.json`
- `../templates/form-fill-acroform/cases/italy-schengen-visa-example/extract_pdfs_key_info.py`
- `../templates/form-fill-acroform/cases/italy-schengen-visa-example/USER-FINAL-SUMMARY.template.md`

## Usage procedure

1. Use `fill probe` to determine whether there is an AcroForm. If there is none, handle it with the overlay procedure in forms-guide.
2. Use `fill inspect` to get all field names, page numbers, types, maximum lengths, and the allowed values of checkbox/radio. Check again for every form; do not reuse the example field names as they are.
3. Extract information from the materials the user provided. Leave unknown values blank. Replace `EXAMPLE PERSON`, `TEST00000`, and the placeholder contact details in the example with sourced data.
4. Convert dates to the form requirements, and write the corresponding Latin-script spelling in Latin-only fields. Record the original value, its source, and the basis for the conversion.
5. Locate fields by `qname` and `page_no`. The same short field name can belong to different parent nodes, so do not write by short name alone.
6. Call `fill apply` to write the fields, then verify page count, readability, and field values. Invalid fields, wrong page numbers, and invalid options must raise errors.
7. Use `fill rasterize` to check the text and checked states page by page. List non-AcroForm items such as photos and signatures as things the person must do themselves.
8. Output the PDF and separate filling notes, and list the missing information. Do not claim that visual checks which were not run have passed.

Keep names, passport numbers, addresses, and contact details only in the local working directory the user specified, and do not save them as skill case or submission material. Do not commit filled PDFs to the source repository.
