import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { TestCaseService } from 'src/app/shared/services/test-case.service';
import { map, of, switchMap } from 'rxjs';
import { TestCaseDetailResponse } from 'src/app/shared/modles/test-case.model';

@Component({
  selector: 'app-test-case-viewer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './test-case-viewer.component.html',
  styleUrls: ['./test-case-viewer.component.css']
})
export class TestCaseViewerComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private testCaseService = inject(TestCaseService);

  testCase$ = this.route.paramMap.pipe(
    switchMap(params => {
      const testCaseId = params.get('testCaseId');
      const moduleId = params.get('moduleId');
      
      if (!testCaseId || !moduleId) {
        return of(null);
      }
      
      return this.testCaseService.getTestCaseById(moduleId, testCaseId);
    })
  );

  ngOnInit(): void {}
}