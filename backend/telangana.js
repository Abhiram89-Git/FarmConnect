// https://www.telangana.gov.in/about/districts/ lists Rangareddy as one word.
// Preserve the existing FarmConnect and mirror spelling for saved locations.
const districts = [
  'Adilabad', 'Bhadradri Kothagudem', 'Hanumakonda', 'Hyderabad', 'Jagtial',
  'Jangaon', 'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy',
  'Karimnagar', 'Khammam', 'Kumuram Bheem', 'Mahabubabad', 'Mahabubnagar',
  'Mancherial', 'Medak', 'Medchal-Malkajgiri', 'Mulugu', 'Nagarkurnool',
  'Nalgonda', 'Narayanpet', 'Nirmal', 'Nizamabad', 'Peddapalli',
  'Rajanna Sircilla', 'Ranga Reddy', 'Sangareddy', 'Siddipet', 'Suryapet',
  'Vikarabad', 'Wanaparthy', 'Warangal', 'Yadadri Bhuvanagiri'
];

const key = name => name.toLowerCase().replace(/[\s-]/g, '');
const names = new Map(districts.map(name => [key(name), name]));

function districtName(state, district) {
  if (state.toLowerCase() !== 'telangana' || typeof district !== 'string') return district;
  return names.get(key(district)) || district;
}

module.exports = { districts, districtName };
