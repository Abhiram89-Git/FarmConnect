export function weatherAdvice(t) {
  return {
    rain: t('Rain likely: check drainage and the forecast before irrigating.',
      'மழை வாய்ப்பு அதிகம். நீர்ப்பாசனத்திற்கு முன் வடிகாலையும் முன்னறிவிப்பையும் பாருங்கள்.',
      'వర్షం పడే అవకాశం ఎక్కువ. నీరు పెట్టే ముందు నీటి పారుదల, వాతావరణ సూచన చూడండి.',
      'बारिश की संभावना है। सिंचाई से पहले जल निकासी और पूर्वानुमान देखें।'),
    wind: t('Strong wind: postpone spraying to reduce drift.',
      'பலத்த காற்று: மருந்து பரவாமல் இருக்கத் தெளிப்பை ஒத்திவைக்கவும்.',
      'బలమైన గాలి: మందు పక్కకు వెళ్లకుండా పిచికారీ వాయిదా వేయండి.',
      'तेज़ हवा में दवा का छिड़काव टालें ताकि दवा आसपास न फैले।'),
    heat: t('High heat: check soil moisture and plan fieldwork for cooler hours.',
      'அதிக வெப்பம்: மண் ஈரத்தைப் பார்த்து வெயில் குறைந்த நேரத்தில் பணி செய்யவும்.',
      'అధిక వేడి: నేల తేమ చూసి చల్లని వేళల్లో పొలం పనులు చేయండి.',
      'तेज़ गर्मी: मिट्टी की नमी जाँचें और ठंडे समय में खेत का काम करें।'),
    dry: t('Low rain chance: check root-zone moisture before watering.',
      'மழை வாய்ப்பு குறைவு: நீர் பாய்ச்சும் முன் வேர் பகுதியில் ஈரம் பார்க்கவும்.',
      'వర్ష సూచన తక్కువ: నీరు పెట్టే ముందు వేర్ల దగ్గర తేమ చూడండి.',
      'बारिश की संभावना कम है। सिंचाई से पहले जड़ों के पास नमी जाँचें।'),
    humid: t('High humidity: inspect leaves for signs of disease.',
      'அதிக ஈரப்பதம்: நோய் அறிகுறிகளுக்கு இலைகளைப் பாருங்கள்.',
      'అధిక తేమ: ఆకులపై వ్యాధి లక్షణాలు చూడండి.',
      'अधिक नमी: पत्तियों पर रोग के लक्षण देखें।')
  }
}

export function farmAlerts({ high, rain, wind, humidity, precipitation = 0 }) {
  const alerts = []
  if (wind >= 20) alerts.push('wind')
  if (high >= 35) alerts.push('heat')
  if (rain >= 60) alerts.push('rain')
  if (humidity > 85) alerts.push('humid')
  if (high >= 30 && Number.isFinite(rain) && rain <= 20 && precipitation === 0) alerts.push('dry')
  return alerts
}

export function currentAlerts(report) {
  const today = report.forecast.find(day => day.date === report.time.slice(0, 10))
  return farmAlerts({ high: report.temperature, rain: today?.rain, wind: report.wind,
    humidity: report.humidity, precipitation: report.precipitation })
}
