/**
 * Dynamic business-specific booking field configuration for WhatsApp automated booking.
 * Keyed by business_types.key across all 8 OpsPilot verticals.
 */
const BUSINESS_BOOKING_FIELDS = {
    ac_hvac: [
        { key: 'ac_type', label: 'AC Type', prompt: { en: 'What type of AC is it? (e.g. Split, Window, Cassette)', gu: 'AC નો પ્રકાર કયો છે? (દા.ત. Split, Window, Cassette)', hi: 'AC किस प्रकार का है? (जैसे Split, Window, Cassette)' } },
        { key: 'capacity', label: 'Capacity', prompt: { en: 'What is the AC capacity? (e.g. 1 Ton, 1.5 Ton, 2 Ton)', gu: 'AC ની કેપેસિટી કેટલી છે? (દા.ત. 1.5 Ton, 2 Ton)', hi: 'AC की क्षमता कितनी है? (जैसे 1.5 Ton, 2 Ton)' } },
        { key: 'issue', label: 'Issue', prompt: { en: 'What issue are you facing? (e.g. Not cooling, Water leak, Noise)', gu: 'AC માં શું સમસ્યા છે? (દા.ત. કૂલિંગ નથી, પાણી લીક)', hi: 'AC में क्या समस्या है? (जैसे कूलिंग नहीं, पानी लीक)' } },
        { key: 'service_mode', label: 'Repair or Maintenance', prompt: { en: 'Do you need Repair or Maintenance?', gu: 'તમારે Repair જોઈએ છે કે Maintenance?', hi: 'आपको Repair चाहिए या Maintenance?' } },
    ],
    solar: [
        { key: 'system_capacity', label: 'System Capacity', prompt: { en: 'What is your solar system capacity? (e.g. 3 kW, 5 kW)', gu: 'સોલાર સિસ્ટમની કેપેસિટી કેટલી છે? (દા.ત. 3 kW, 5 kW)', hi: 'सोलर सिस्टम की क्षमता कितनी है? (जैसे 3 kW, 5 kW)' } },
        { key: 'service_mode', label: 'Installation or Repair', prompt: { en: 'Is this for Installation or Repair?', gu: 'આ Installation માટે છે કે Repair માટે?', hi: 'यह Installation के लिए है या Repair के लिए?' } },
        { key: 'site_location', label: 'Site Location', prompt: { en: 'What type of site is it? (e.g. Rooftop Residential, Commercial)', gu: 'સાઇટ કેવા પ્રકારની છે? (દા.ત. ઘરની છત, કોમર્શિયલ)', hi: 'साइट किस प्रकार की है? (जैसे छत, कमर्शियल)' } },
    ],
    ro_water_purifier: [
        { key: 'brand', label: 'RO Brand', prompt: { en: 'Which RO brand do you have? (e.g. Kent, Aquaguard, Pureit)', gu: 'તમારી પાસે કઈ બ્રાન્ડનું RO છે? (દા.ત. Kent, Aquaguard)', hi: 'आपके पास किस ब्रांड का RO है? (जैसे Kent, Aquaguard)' } },
        { key: 'model', label: 'Model', prompt: { en: 'What is the RO model name or type?', gu: 'RO નું મોડેલ નામ શું છે?', hi: 'RO का मॉडल नाम क्या है?' } },
        { key: 'water_issue', label: 'Water Issue', prompt: { en: 'What water issue are you experiencing? (e.g. Low flow, Bad taste, Leakage)', gu: 'પાણીની શું સમસ્યા છે? (દા.ત. ધીમું પાણી, સ્વાદ, લીકેજ)', hi: 'पानी की क्या समस्या है? (जैसे कम फ्लो, स्वाद, लीकेज)' } },
    ],
    cctv_security: [
        { key: 'camera_count', label: 'Camera Count', prompt: { en: 'How many CCTV cameras are involved?', gu: 'કેટલા CCTV કેમેરા છે?', hi: 'कितने CCTV कैमरे हैं?' } },
        { key: 'service_mode', label: 'Installation or Maintenance', prompt: { en: 'Do you need Installation or Maintenance?', gu: 'તમારે Installation જોઈએ છે કે Maintenance?', hi: 'आपको Installation चाहिए या Maintenance?' } },
    ],
    appliance_repair: [
        { key: 'appliance_type', label: 'Appliance Type', prompt: { en: 'Which appliance needs service? (e.g. Refrigerator, Washing Machine, Microwave)', gu: 'કયા એપ્લાયન્સ માટે સર્વિસ જોઈએ છે? (દા.ત. ફ્રિજ, વોશિંગ મશીન)', hi: 'किस उपकरण की सर्विस चाहिए? (जैसे फ्रिज, वॉशिंग मशीन)' } },
        { key: 'brand', label: 'Brand', prompt: { en: 'What is the appliance brand? (e.g. LG, Samsung, Whirlpool)', gu: 'એપ્લાયન્સની બ્રાન્ડ કઈ છે?', hi: 'उपकरण का ब्रांड क्या है?' } },
        { key: 'issue', label: 'Issue', prompt: { en: 'Please describe the issue with the appliance.', gu: 'કૃપા કરીને સમસ્યા જણાવો.', hi: 'कृपया समस्या बताएं।' } },
    ],
    plumbing: [
        { key: 'plumbing_type', label: 'Plumbing Category', prompt: { en: 'Is the issue Leakage, Blockage, or Installation?', gu: 'સમસ્યા Leakage, Blockage કે Installation ની છે?', hi: 'समस्या Leakage, Blockage या Installation की है?' } },
        { key: 'issue_details', label: 'Details', prompt: { en: 'Please briefly describe the plumbing issue (e.g. bathroom tap, kitchen sink).', gu: 'કૃપા કરીને પ્લમ્બિંગની વિગત જણાવો.', hi: 'कृपया प्लंबिंग समस्या का विवरण दें।' } },
    ],
    electrical: [
        { key: 'electrical_problem', label: 'Electrical Problem', prompt: { en: 'What electrical problem are you facing? (e.g. MCB tripping, no power, sparking)', gu: 'કઈ ઇલેક્ટ્રિકલ સમસ્યા છે? (દા.ત. MCB ટ્રિપ, પાવર નથી)', hi: 'क्या इलेक्ट्रिकल समस्या है? (जैसे MCB ट्रिप, पावर नहीं)' } },
        { key: 'required_service', label: 'Required Service', prompt: { en: 'Which electrical service is required? (e.g. Wiring, Switchboard, Fan/Light)', gu: 'કઈ સર્વિસ જોઈએ છે? (દા.ત. વાયરિંગ, સ્વિચબોર્ડ, પંખો)', hi: 'कौन सी सर्विस चाहिए? (जैसे वायरिंग, स्विचबोर्ड, पंखा)' } },
    ],
    cleaning: [
        { key: 'property_type', label: 'Property Type', prompt: { en: 'What is the property type? (e.g. 2 BHK Apartment, Villa, Office)', gu: 'પ્રોપર્ટીનો પ્રકાર શું છે? (દા.ત. 2 BHK, વિલા, ઓફિસ)', hi: 'प्रॉपर्टी का प्रकार क्या है? (जैसे 2 BHK, विला, ऑफिस)' } },
        { key: 'area', label: 'Area', prompt: { en: 'What is the approximate area or number of rooms?', gu: 'અંદાજિત એરિયા અથવા રૂમની સંખ્યા કેટલી છે?', hi: 'अनुमानित क्षेत्रफल या कमरों की संख्या क्या है?' } },
        { key: 'cleaning_type', label: 'Cleaning Type', prompt: { en: 'Which cleaning type do you need? (e.g. Deep Cleaning, Sofa, Kitchen)', gu: 'કયા પ્રકારની સફાઈ જોઈએ છે? (દા.ત. Deep Cleaning, Sofa)', hi: 'किस प्रकार की सफाई चाहिए? (जैसे Deep Cleaning, Sofa)' } },
    ],
};

function getBookingFieldsForBusiness(businessTypeKey) {
    if (!businessTypeKey) return [];
    const normalized = String(businessTypeKey).trim().toLowerCase();
    return BUSINESS_BOOKING_FIELDS[normalized] || [];
}

module.exports = {
    BUSINESS_BOOKING_FIELDS,
    getBookingFieldsForBusiness,
};
