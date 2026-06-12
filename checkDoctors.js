require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGO_URI).then(async () => {
  const Doctor = require('./models/Doctor');
  
  const docs = await Doctor.find();
  
  console.log("Total doctors found:", docs.length);
  console.log("─────────────────────────────");
  
  docs.forEach(d => {
    console.log('Name:', JSON.stringify(d.name));
    console.log('Specialty:', JSON.stringify(d.specialty));
    console.log('─────────────────────────────');
  });

  // Test the regex search directly
  const dentist = await Doctor.findOne({
    specialty: { $regex: 'Dentist', $options: 'i' }
  });
  console.log('Regex search for Dentist:', dentist ? dentist.name : 'NOT FOUND');

  const cardio = await Doctor.findOne({
    specialty: { $regex: 'Cardiologist', $options: 'i' }
  });
  console.log('Regex search for Cardiologist:', cardio ? cardio.name : 'NOT FOUND');

  process.exit();
});