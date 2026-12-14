import unittest
from copy import deepcopy

from director import ASPECTS,POSTER_FIELDS,SCHEMA,aspect_name,registry,validate


def sample():
    return {**dict.fromkeys(POSTER_FIELDS,'Validated fixture'),
            'schema':SCHEMA,'composition':'view-through','background':'laboratory',
            'palette':{'top':'#201E43','bottom':'#294352','accent':'#7AEFFF'},
            'lines':['PHÉP THỬ'],'marks':[[{'text':'THỬ','color':'cyan'}]],'sourceIds':['fixture'],
            'layers':[{'role':'subject','asset':'ripple','x':.65,'y':.46,'scale':1.4},
                      {'role':'character','pose':'pointing','x':.33,'y':.74,'scale':1.5}]}


class DirectorTests(unittest.TestCase):
    def test_pose_registry_and_aspect_contract(self):
        digest,_=registry()
        self.assertEqual(len(digest['poseIds']),20)
        for aspect,size in ASPECTS.items():
            self.assertEqual(aspect_name(size),aspect)
        for pose in digest['poseIds']:
            plan=sample()
            plan['layers'][1]['pose']=pose
            self.assertEqual(validate(plan,{'sources':[{'id':'fixture'}]}),{})

    def test_rejects_missing_claim_or_unregistered_layer(self):
        with self.assertRaises(ValueError):validate(sample(),{'sources':[]})
        wrong=sample()
        wrong['layers'][0]['asset']='missing'
        with self.assertRaises(ValueError):validate(wrong)

    def test_aspect_override_and_emphasis_boundaries(self):
        plan=sample()
        plan['layers'][1]['aspects']={'1:1':{'x':.39,'y':.71,'scale':1.56}}
        validate(plan)
        wrong=deepcopy(plan)
        wrong['layers'][1]['aspects']['1:1']['x']=10
        with self.assertRaises(ValueError):validate(wrong)
        wrong=deepcopy(plan)
        wrong['marks'][0][0]['text']='absent'
        with self.assertRaises(ValueError):validate(wrong)


if __name__=='__main__':
    unittest.main()
