import Joi from 'joi';
import { objectId } from './customValidation.js';

const createSubject = {
  body: Joi.object().keys({
    name: Joi.string().required().trim(),
    code: Joi.string().required().trim(),
    type: Joi.string().valid('theory', 'practical', 'both').default('theory'),
    description: Joi.string().trim(),
    category: Joi.string().valid('core', 'elective', 'language', 'skill', 'other').required(),
    credits: Joi.number().min(0).required(),
    weeklyClasses: Joi.object({
      theory: Joi.number().min(0).default(0),
      practical: Joi.number().min(0).default(0)
    }),
    syllabus: Joi.array().items(
      Joi.object({
        unit: Joi.string().required(),
        topics: Joi.array().items(
          Joi.object({
            title: Joi.string().required(),
            description: Joi.string(),
            duration: Joi.number().min(0)
          })
        )
      })
    ),
    assignedTeachers: Joi.array().items(
      Joi.object({
        teacherId: Joi.string().custom(objectId).required(),
        classId: Joi.string().custom(objectId).required(),
        section: Joi.string(),
        academicYear: Joi.string().required()
      })
    ),
    evaluationCriteria: Joi.object({
      theory: Joi.object({
        weightage: Joi.number().min(0).max(100),
        passingPercentage: Joi.number().min(0).max(100)
      }),
      practical: Joi.object({
        weightage: Joi.number().min(0).max(100),
        passingPercentage: Joi.number().min(0).max(100)
      }),
      continuous: Joi.object({
        weightage: Joi.number().min(0).max(100),
        components: Joi.array().items(
          Joi.object({
            name: Joi.string().required(),
            weightage: Joi.number().min(0).max(100).required()
          })
        )
      })
    }),
    applicableClasses: Joi.array().items(
      Joi.object({
        class: Joi.string().custom(objectId).required(),
        stream: Joi.string()
      })
    ),
    schoolId: Joi.string().custom(objectId).required(),
    status: Joi.string().valid('active', 'inactive').default('active')
  })
};

const getSubjects = {
  query: Joi.object().keys({
    schoolId: Joi.string().custom(objectId).required(),
    status: Joi.string().valid('active', 'inactive'),
    category: Joi.string().valid('core', 'elective', 'language', 'skill', 'other'),
    type: Joi.string().valid('theory', 'practical', 'both'),
    class: Joi.string().custom(objectId),
    search: Joi.string(),
    page: Joi.number().min(1),
    limit: Joi.number().min(1),
    sort: Joi.string()
  })
};

const updateSubject = {
  params: Joi.object().keys({
    id: Joi.string().custom(objectId).required()
  }),
  body: Joi.object().keys({
    name: Joi.string().trim(),
    code: Joi.string().trim(),
    type: Joi.string().valid('theory', 'practical', 'both'),
    description: Joi.string().trim(),
    category: Joi.string().valid('core', 'elective', 'language', 'skill', 'other'),
    credits: Joi.number().min(0),
    weeklyClasses: Joi.object({
      theory: Joi.number().min(0),
      practical: Joi.number().min(0)
    }),
    syllabus: Joi.array().items(
      Joi.object({
        unit: Joi.string().required(),
        topics: Joi.array().items(
          Joi.object({
            title: Joi.string().required(),
            description: Joi.string(),
            duration: Joi.number().min(0)
          })
        )
      })
    ),
    assignedTeachers: Joi.array().items(
      Joi.object({
        teacherId: Joi.string().custom(objectId).required(),
        classId: Joi.string().custom(objectId).required(),
        section: Joi.string(),
        academicYear: Joi.string().required()
      })
    ),
    evaluationCriteria: Joi.object({
      theory: Joi.object({
        weightage: Joi.number().min(0).max(100),
        passingPercentage: Joi.number().min(0).max(100)
      }),
      practical: Joi.object({
        weightage: Joi.number().min(0).max(100),
        passingPercentage: Joi.number().min(0).max(100)
      }),
      continuous: Joi.object({
        weightage: Joi.number().min(0).max(100),
        components: Joi.array().items(
          Joi.object({
            name: Joi.string().required(),
            weightage: Joi.number().min(0).max(100).required()
          })
        )
      })
    }),
    applicableClasses: Joi.array().items(
      Joi.object({
        class: Joi.string().custom(objectId).required(),
        stream: Joi.string()
      })
    ),
    status: Joi.string().valid('active', 'inactive')
  })
    .min(1) // At least one field must be present
};

const addResource = {
  params: Joi.object().keys({
    id: Joi.string().custom(objectId).required()
  }),
  body: Joi.object().keys({
    title: Joi.string().required(),
    type: Joi.string().valid('book', 'website', 'video', 'document', 'other').required(),
    url: Joi.string().uri(),
    author: Joi.string(),
    description: Joi.string()
  })
};

export const subjectValidation = {
  createSubject,
  getSubjects,
  updateSubject,
  addResource
}; 