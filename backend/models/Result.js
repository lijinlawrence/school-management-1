import mongoose from 'mongoose';

const resultSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam' },
  subjectScores: [{
    subject: String,
    marksObtained: Number
  }],
  totalMarks: Number,
  percentage: Number,
  grade: String,
  remarks: String
}, { timestamps: true });

export default mongoose.model('Result', resultSchema); 