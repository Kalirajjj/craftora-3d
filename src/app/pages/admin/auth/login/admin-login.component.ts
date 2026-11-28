import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminAuthService } from '../../../../services/admin-auth.service';
import { PrintBuildArtComponent } from '../../../../components/print-build-art/print-build-art.component';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PrintBuildArtComponent],
  templateUrl: './admin-login.component.html',
  styleUrls: ['./admin-login.component.css']
})
export class AdminLoginComponent implements OnInit {
  private auth = inject(AdminAuthService);
  private router = inject(Router);
  username = '';
  password = '';
  isBusy = false;
  errorMessage = '';
  showPassword = false;

  ngOnInit(): void {
    if (this.auth.isAuthenticated()) {
      this.router.navigate(['/admin/dashboard']);
    }
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  signIn(): void {
    this.isBusy = true;
    this.errorMessage = '';
    this.auth.login(this.username, this.password).subscribe({
      next: () => {
        this.isBusy = false;
        this.router.navigate(['/admin/dashboard']);
      },
      error: err => {
        this.isBusy = false;
        this.errorMessage = err?.status === 429
          ? (err.error?.message || 'Too many attempts. Please wait a few minutes and try again.')
          : err?.status === 401
            ? 'The username or password is incorrect.'
            : 'Could not sign in right now. Please try again.';
      }
    });
  }
}
